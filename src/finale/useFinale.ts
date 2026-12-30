import { useEffect, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { getMatchups } from "../api/sleeper";
import type { SleeperMatchup } from "../api/types";
import { useSeasonContext } from "../context/SeasonContext";
import { useNflState } from "../hooks/useNflState";
import { usePlayers } from "../hooks/usePlayers";
import { usePlayoffBracket } from "../hooks/usePlayoffBracket";
import { useTeams } from "../hooks/useTeams";
import * as mediaApi from "../media/api";
import { MEDIA_CONFIG } from "../media/config";
import { computeEditionsWithCards } from "../media/roomData";
import {
  FINALE,
  NFL_SCHEDULE_URL,
  finaleAvailableAt,
  isFinalWeekPlayed,
  isFinaleUnlocked,
  type NflGame,
} from "./config";
import { buildFinaleData, type FinaleData } from "./finaleData";

const WEEKS = Array.from({ length: FINALE.finalWeek }, (_, i) => i + 1);
const MAX_TIMEOUT_MS = 6 * 60 * 60 * 1000;

/** Flips to true at the unlock time, also in an app that was left open overnight. */
function useUnlocked(): boolean {
  const [unlocked, setUnlocked] = useState(() => isFinaleUnlocked());
  useEffect(() => {
    if (unlocked) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      if (isFinaleUnlocked()) setUnlocked(true);
      else timer = setTimeout(check, Math.min(finaleAvailableAt().getTime() - Date.now() + 500, MAX_TIMEOUT_MS));
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [unlocked]);
  return unlocked;
}

/**
 * Whether the finale may be shown: unlocked, the season not manually moved
 * on, and the championship week's last NFL game over — a delayed Monday
 * night game must never crown the wrong team.
 */
export function useFinaleReady(): boolean {
  const unlocked = useUnlocked() && MEDIA_CONFIG.season === FINALE.season;
  const nfl = useNflState().data;
  const weekPassed =
    nfl !== undefined &&
    (nfl.season !== FINALE.season || nfl.season_type !== "regular" || nfl.week > FINALE.finalWeek);

  const scheduleQuery = useQuery({
    queryKey: ["finale", "schedule", FINALE.season],
    queryFn: async () => {
      const res = await fetch(NFL_SCHEDULE_URL);
      if (!res.ok) throw new Error(`Schedule request failed: ${res.status}`);
      return isFinalWeekPlayed((await res.json()) as NflGame[]);
    },
    enabled: unlocked && nfl !== undefined && !weekPassed,
    staleTime: 60 * 1000,
    refetchInterval: (query) => (query.state.data ? false : 5 * 60 * 1000),
  });

  return unlocked && (weekPassed || scheduleQuery.data === true);
}

/** Everything the story shows. Undefined while loading, null if there is no champion to show. */
export function useFinaleData(): FinaleData | null | undefined {
  const { chain } = useSeasonContext();
  // Pinned to the finale's own season: next year's league must not replace it.
  const leagueId = chain.find((s) => s.season === FINALE.season)?.leagueId ?? "";

  const teamsResult = useTeams(leagueId, { requirePotentialPoints: false });
  const bracketResult = usePlayoffBracket(leagueId);
  const playersQuery = usePlayers();
  const matchupQueries = useQueries({
    queries: WEEKS.map((week) => ({
      queryKey: ["matchups", leagueId, week],
      queryFn: () => getMatchups(leagueId, week),
      staleTime: 60 * 1000,
      enabled: Boolean(leagueId),
    })),
  });

  const editionsQuery = useQuery({
    queryKey: ["mediaRoom", "editions", FINALE.season],
    queryFn: () => mediaApi.getRevealedWeeks(FINALE.season),
  });
  const responseIds = (editionsQuery.data ?? []).flatMap((e) => e.responses.map((r) => r.id));
  const likesQuery = useQuery({
    queryKey: ["mediaRoom", "likes", FINALE.season, responseIds.length],
    queryFn: () => mediaApi.getLikes(responseIds),
    enabled: responseIds.length > 0,
  });

  if (
    !leagueId ||
    teamsResult.isLoading ||
    bracketResult.isLoading ||
    playersQuery.isLoading ||
    matchupQueries.some((q) => q.isLoading) ||
    editionsQuery.isLoading ||
    likesQuery.isLoading
  ) {
    return undefined;
  }
  // Without the league's own data, or with half the applause, better no story than a wrong one.
  if (
    !teamsResult.data ||
    !bracketResult.bracket ||
    matchupQueries.some((q) => !q.data) ||
    !editionsQuery.data ||
    (responseIds.length > 0 && !likesQuery.data)
  ) {
    return null;
  }

  const teams = teamsResult.data.teams;
  return buildFinaleData({
    season: FINALE.season,
    teams,
    matchupsByWeek: new Map<number, SleeperMatchup[]>(WEEKS.map((w, i) => [w, matchupQueries[i].data ?? []])),
    bracket: bracketResult.bracket,
    players: playersQuery.data ?? {},
    editions: computeEditionsWithCards(editionsQuery.data, teams, likesQuery.data ?? [], null, new Date()),
  });
}

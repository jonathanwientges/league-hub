import { useLeague } from "./useLeague";
import { useRosters } from "./useRosters";
import { useUsers } from "./useUsers";
import { useLiveUserAvatars } from "./useLiveAvatars";
import { useCurrentWeek } from "./useCurrentWeek";
import { usePlayers } from "./usePlayers";
import { useRegularSeasonMatchups } from "./useMatchups";
import { assembleTeams, enrichUsersWithLiveAvatars } from "../domain/team";
import { buildAllWeekResults, buildWeekResultsByRoster } from "../domain/weeklyResults";
import { buildH2hMap } from "../domain/h2h";
import {
  getStartingSlots,
  buildPlayerPositionsMap,
  computeAllTeamsPotentialPoints,
  mergeTeamsWithPotentialPoints,
  isWeekFinal,
} from "../domain/potentialPoints";
import { LEAGUE_CONFIG } from "../config/league";
import type { Team, H2hMap } from "../domain/types";
import type { SleeperMatchup } from "../api/types";

export interface TeamsData {
  teams: Team[];
  h2hMap: H2hMap;
  playoffWeekStart: number;
  currentWeek: number;
  /**
   * False while the player list (needed for Potential Points) is still
   * loading — teams then carry potentialPointsTotal 0. Only possible when
   * the caller opted out with { requirePotentialPoints: false }.
   */
  potentialPointsReady: boolean;
}

export interface UseTeamsOptions {
  /**
   * Default true: data stays undefined until Potential Points can be
   * computed. Pages that only need records/standings (Standings, Playoffs)
   * pass false so they render as soon as the league data is in, without
   * waiting for the player list; PP columns fill in once it arrives.
   */
  requirePotentialPoints?: boolean;
}

/**
 * Combines league/rosters/users/matchups into the unified Team model + h2h
 * map. This is the hook layer's job, not domain/'s — domain functions stay
 * pure, this is what feeds them real fetched data.
 */
export function useTeams(leagueId: string, options: UseTeamsOptions = {}) {
  const requirePotentialPoints = options.requirePotentialPoints ?? true;
  const leagueQuery = useLeague(leagueId);
  const rostersQuery = useRosters(leagueId);
  const usersQuery = useUsers(leagueId);
  const liveAvatarById = useLiveUserAvatars(usersQuery.data);
  const { currentWeek, isLoading: currentWeekLoading, error: currentWeekError } = useCurrentWeek(leagueId);
  const playersQuery = usePlayers();

  const playoffWeekStart =
    leagueQuery.data?.settings.playoff_week_start ??
    LEAGUE_CONFIG.regularSeasonWeeks + 1;

  const matchupQueries = useRegularSeasonMatchups(
    leagueId,
    playoffWeekStart,
    currentWeek
  );

  const isLoading =
    leagueQuery.isLoading ||
    rostersQuery.isLoading ||
    usersQuery.isLoading ||
    (requirePotentialPoints && playersQuery.isLoading) ||
    currentWeekLoading ||
    matchupQueries.some((q) => q.isLoading);

  const error =
    leagueQuery.error ??
    rostersQuery.error ??
    usersQuery.error ??
    (requirePotentialPoints ? playersQuery.error : null) ??
    currentWeekError ??
    matchupQueries.find((q) => q.error)?.error ??
    null;

  let data: TeamsData | undefined;
  if (
    leagueQuery.data &&
    rostersQuery.data &&
    usersQuery.data &&
    (playersQuery.data || !requirePotentialPoints) &&
    currentWeek !== undefined &&
    matchupQueries.every((q) => q.data)
  ) {
    const matchupsByWeek = new Map<number, SleeperMatchup[]>();
    matchupQueries.forEach((q, i) => {
      matchupsByWeek.set(i + 1, q.data ?? []);
    });

    // Sleeper returns live/partial scores for the current week (and a 0-0
    // placeholder for future ones) well before it's actually final — reading
    // those as decided games would let an in-progress matchup's leader flip
    // head-to-head tiebreakers (and W/L history) before the week is over.
    // Standings/pick-race/playoff seeding must only see completed weeks;
    // team.wins/losses/pointsFor stay authoritative from roster.settings
    // regardless (see assembleTeams), so this only trims what h2h/weekly
    // results are derived from.
    const finalMatchupsByWeek = new Map(
      [...matchupsByWeek].filter(([week]) => isWeekFinal(week, currentWeek))
    );

    const allWeekResults = buildAllWeekResults(finalMatchupsByWeek);
    const weekResultsByRoster = buildWeekResultsByRoster(finalMatchupsByWeek);
    const h2hMap = buildH2hMap(allWeekResults);
    const baseTeams = assembleTeams(
      rostersQuery.data,
      enrichUsersWithLiveAvatars(usersQuery.data, liveAvatarById),
      weekResultsByRoster
    );

    let teams = baseTeams;
    const potentialPointsReady = Boolean(playersQuery.data);
    if (playersQuery.data) {
      const startingSlots = getStartingSlots(leagueQuery.data.roster_positions);
      const playerPositions = buildPlayerPositionsMap(playersQuery.data);
      const potentialPointsByRoster = computeAllTeamsPotentialPoints(
        rostersQuery.data.map((r) => r.roster_id),
        matchupsByWeek,
        startingSlots,
        playerPositions,
        playoffWeekStart,
        currentWeek
      );
      teams = mergeTeamsWithPotentialPoints(baseTeams, potentialPointsByRoster);
    }

    data = { teams, h2hMap, playoffWeekStart, currentWeek, potentialPointsReady };
  }

  return {
    data,
    isLoading,
    error,
    league: leagueQuery.data,
  };
}

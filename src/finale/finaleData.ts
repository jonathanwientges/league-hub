import type { SleeperMatchup, SleeperPlayer } from "../api/types";
import { isTeamRef, type BracketGame, type PlayoffBracket } from "../domain/playoffBracket";
import type { Team } from "../domain/types";
import { computeLeaderboard, type EditionWithCards } from "../media/roomData";

export interface FinaleWin {
  opponent: Team;
  pointsFor: number;
  pointsAgainst: number;
}

export interface Finalist {
  team: Team;
  /** Playoff wins on the way to the final, in order. */
  wins: FinaleWin[];
}

export interface FinaleMediaWinner {
  team: Team;
  totalLikes: number;
  quoteWins: number;
  quote: string | null;
}

export interface FinaleData {
  season: string;
  teamCount: number;
  weekCount: number;
  highScore: { team: Team; points: number; week: number };
  closestGame: { winner: Team; loser: Team; winnerPoints: number; loserPoints: number; margin: number; week: number } | null;
  bestPlayer: { name: string; points: number; team: Team } | null;
  media: FinaleMediaWinner | null;
  /** Fixed order (home, away), so the card before the reveal doesn't give the winner away. */
  finalists: [Finalist, Finalist];
  champion: Finalist;
  runnerUp: Team;
  finalScore: FinaleWin;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function findHighScore(matchupsByWeek: Map<number, SleeperMatchup[]>, teams: Map<number, Team>) {
  let best: FinaleData["highScore"] | null = null;
  for (const [week, matchups] of matchupsByWeek) {
    for (const m of matchups) {
      const team = teams.get(m.roster_id);
      if (team && m.points > (best?.points ?? 0)) best = { team, points: m.points, week };
    }
  }
  return best;
}

export function findClosestGame(
  matchupsByWeek: Map<number, SleeperMatchup[]>,
  teams: Map<number, Team>
): FinaleData["closestGame"] {
  let best: FinaleData["closestGame"] = null;
  for (const [week, matchups] of matchupsByWeek) {
    const byId = new Map<number, SleeperMatchup[]>();
    for (const m of matchups) {
      if (m.matchup_id === null) continue;
      byId.set(m.matchup_id, [...(byId.get(m.matchup_id) ?? []), m]);
    }
    for (const pair of byId.values()) {
      if (pair.length !== 2) continue;
      const [w, l] = pair[0].points >= pair[1].points ? pair : [pair[1], pair[0]];
      const margin = round2(w.points - l.points);
      const winner = teams.get(w.roster_id);
      const loser = teams.get(l.roster_id);
      // margin 0 is a tie (or an unplayed 0:0), not a narrow win.
      if (!winner || !loser || margin <= 0 || margin >= (best?.margin ?? Infinity)) continue;
      best = { winner, loser, winnerPoints: w.points, loserPoints: l.points, margin, week };
    }
  }
  return best;
}

/** Best single-week score by a player who was actually started. */
export function findBestPlayer(
  matchupsByWeek: Map<number, SleeperMatchup[]>,
  teams: Map<number, Team>,
  players: Record<string, SleeperPlayer>
): FinaleData["bestPlayer"] {
  let best: { id: string; points: number; team: Team } | null = null;
  for (const matchups of matchupsByWeek.values()) {
    for (const m of matchups) {
      const team = teams.get(m.roster_id);
      if (!team) continue;
      for (const id of m.starters ?? []) {
        const points = m.players_points?.[id] ?? 0;
        if (points > (best?.points ?? 0)) best = { id, points, team };
      }
    }
  }
  const name = best ? players[best.id]?.full_name : null;
  return best && name ? { name, points: best.points, team: best.team } : null;
}

/**
 * Most applause over the season, as on the Media Room leaderboard. Ties:
 * more Zitat-der-Woche wins, then the single most applauded statement.
 */
export function findMediaWinner(editions: EditionWithCards[], teams: Team[]): FinaleMediaWinner | null {
  const totals = new Map<number, number>();
  const topCard = new Map<number, { likes: number; answer: string }>();
  for (const card of editions.flatMap((e) => e.cards)) {
    totals.set(card.rosterId, (totals.get(card.rosterId) ?? 0) + card.likeCount);
    const answer = card.answer?.trim();
    if (answer && card.likeCount > (topCard.get(card.rosterId)?.likes ?? 0)) {
      topCard.set(card.rosterId, { likes: card.likeCount, answer });
    }
  }
  const topLikes = (id: number) => topCard.get(id)?.likes ?? 0;
  const winner = computeLeaderboard(
    editions,
    teams,
    [...totals].map(([rosterId, totalLikes]) => ({ rosterId, totalLikes }))
  ).sort(
    (a, b) =>
      b.totalLikes - a.totalLikes || b.quoteWins - a.quoteWins || topLikes(b.rosterId) - topLikes(a.rosterId)
  )[0];
  const team = teams.find((t) => t.rosterId === winner?.rosterId);
  if (!winner || !team || winner.totalLikes === 0) return null;
  return {
    team,
    totalLikes: winner.totalLikes,
    quoteWins: winner.quoteWins,
    quote: topCard.get(team.rosterId)?.answer ?? null,
  };
}

function winIn(game: BracketGame, rosterId: number, teams: Map<number, Team>): FinaleWin | null {
  if (game.winnerRosterId !== rosterId || !isTeamRef(game.home) || !isTeamRef(game.away)) return null;
  const isHome = game.home.rosterId === rosterId;
  const opponent = teams.get(isHome ? game.away.rosterId : game.home.rosterId);
  const pointsFor = isHome ? game.homeScore : game.awayScore;
  const pointsAgainst = isHome ? game.awayScore : game.homeScore;
  if (!opponent || pointsFor === null || pointsAgainst === null) return null;
  return { opponent, pointsFor, pointsAgainst };
}

const ROUNDS_BEFORE_FINAL = ["W1", "W2", "S1", "S2"];

export interface FinaleInput {
  season: string;
  teams: Team[];
  matchupsByWeek: Map<number, SleeperMatchup[]>;
  bracket: PlayoffBracket;
  players: Record<string, SleeperPlayer>;
  editions: EditionWithCards[];
}

/** Null while there is no champion yet. */
export function buildFinaleData(input: FinaleInput): FinaleData | null {
  const { season, teams, matchupsByWeek, bracket, players, editions } = input;
  const teamsById = new Map(teams.map((t) => [t.rosterId, t]));

  const final = bracket.games.find((g) => g.id === "FINAL");
  if (!final || final.winnerRosterId === null || !isTeamRef(final.home) || !isTeamRef(final.away)) return null;

  const finalist = (rosterId: number): Finalist | null => {
    const team = teamsById.get(rosterId);
    if (!team) return null;
    const wins = bracket.games
      .filter((g) => ROUNDS_BEFORE_FINAL.includes(g.id))
      .map((g) => winIn(g, rosterId, teamsById))
      .filter((w): w is FinaleWin => w !== null);
    return { team, wins };
  };

  const home = finalist(final.home.rosterId);
  const away = finalist(final.away.rosterId);
  const finalScore = winIn(final, final.winnerRosterId, teamsById);
  const highScore = findHighScore(matchupsByWeek, teamsById);
  if (!home || !away || !finalScore || !highScore) return null;

  const champion = home.team.rosterId === final.winnerRosterId ? home : away;
  return {
    season,
    teamCount: teams.length,
    weekCount: final.week,
    highScore,
    closestGame: findClosestGame(matchupsByWeek, teamsById),
    bestPlayer: findBestPlayer(matchupsByWeek, teamsById, players),
    media: findMediaWinner(editions, teams),
    finalists: [home, away],
    champion,
    runnerUp: finalScore.opponent,
    finalScore,
  };
}

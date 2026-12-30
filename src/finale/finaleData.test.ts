import { describe, expect, it } from "vitest";
import type { SleeperMatchup, SleeperPlayer } from "../api/types";
import type { BracketGame, PlayoffBracket } from "../domain/playoffBracket";
import type { Team } from "../domain/types";
import type { EditionWithCards, PressCardData } from "../media/roomData";
import { FINALE, finaleAvailableAt, isFinalWeekPlayed, isFinaleUnlocked } from "./config";
import { buildFinaleData, findClosestGame, findMediaWinner } from "./finaleData";
import { marginInYards } from "./format";

const team = (rosterId: number): Team => ({
  rosterId,
  ownerId: String(rosterId),
  displayName: `Manager ${rosterId}`,
  teamName: `Team ${rosterId}`,
  avatarUrl: null,
  division: 1,
  wins: 0,
  losses: 0,
  ties: 0,
  pointsFor: 0,
  pointsAgainst: 0,
  weeklyScores: [],
  potentialPointsTotal: 0,
});
const teams = [team(1), team(2), team(3), team(4)];
const teamsById = new Map(teams.map((t) => [t.rosterId, t]));

const matchup = (
  rosterId: number,
  matchupId: number | null,
  points: number,
  starters: Record<string, number> = {}
): SleeperMatchup => ({
  roster_id: rosterId,
  matchup_id: matchupId,
  points,
  starters: Object.keys(starters),
  players: Object.keys(starters),
  players_points: starters,
});

const game = (
  id: BracketGame["id"],
  week: number,
  home: number,
  away: number,
  homeScore: number,
  awayScore: number
): BracketGame => ({
  id,
  week,
  home: { rosterId: home, seed: null },
  away: { rosterId: away, seed: null },
  homeScore,
  awayScore,
  winnerRosterId: homeScore === awayScore ? null : homeScore > awayScore ? home : away,
  status: "live",
  pairingFoundInSleeper: true,
});

const card = (rosterId: number, likeCount: number, answer: string, isQuoteOfTheWeek = false): PressCardData => ({
  rosterId,
  kind: "media_day",
  teamName: "",
  avatarUrl: null,
  managerName: "",
  question: "",
  answer,
  responseId: `${rosterId}-${answer}`,
  likeCount,
  likedByMe: false,
  isQuoteOfTheWeek,
  badgeLabel: "",
});
const edition = (cards: PressCardData[]): EditionWithCards => ({
  revealAt: "",
  week: 1,
  cards,
  votingOpen: false,
  votingClosed: true,
});

const weekOne = [
  matchup(1, 1, 100, { a: 40 }),
  matchup(2, 1, 99.8, { b: 45.5 }),
  matchup(3, 2, 150),
  matchup(4, 2, 80),
];
const tiedWeek = [matchup(1, 1, 90), matchup(2, 1, 90), matchup(3, null, 70), matchup(4, null, 69.9)];
const unplayedWeek = [matchup(1, 1, 0), matchup(2, 1, 0)];

const players: Record<string, SleeperPlayer> = {
  b: { player_id: "b", full_name: "Joe Burrow", position: "QB", fantasy_positions: null, team: null },
};

const build = (final: BracketGame) => {
  const bracket: PlayoffBracket = {
    seeds: [],
    games: [game("S1", 16, 1, 3, 90, 80), game("S2", 16, 2, 4, 70, 75), final, game("THIRD", 17, 3, 2, 50, 60)],
  };
  const matchupsByWeek = new Map([
    [1, weekOne],
    [2, tiedWeek],
  ]);
  return buildFinaleData({ season: "2026", teams, matchupsByWeek, bracket, players, editions: [] });
};

describe("buildFinaleData", () => {
  it("crowns the winner of the final, with their way there", () => {
    const data = build(game("FINAL", 17, 1, 4, 101, 120.5));
    expect(data?.champion.team.rosterId).toBe(4);
    expect(data?.runnerUp.rosterId).toBe(1);
    expect(data?.champion.wins.map((w) => w.opponent.rosterId)).toEqual([2]);
    expect(data?.finalScore).toMatchObject({ pointsFor: 120.5, pointsAgainst: 101 });
    expect(data?.finalists.map((f) => f.team.rosterId)).toEqual([1, 4]);
  });

  it("returns null while the final has no winner", () => {
    expect(build(game("FINAL", 17, 1, 4, 0, 0))).toBeNull();
  });

  it("finds the season's records", () => {
    const data = build(game("FINAL", 17, 1, 4, 101, 120));
    expect(data?.highScore).toMatchObject({ points: 150, week: 1 });
    expect(data?.closestGame).toMatchObject({ margin: 0.2, week: 1 });
    expect(data?.bestPlayer).toMatchObject({ name: "Joe Burrow", points: 45.5 });
  });

  it("leaves the Media Room out when nobody got any applause", () => {
    expect(build(game("FINAL", 17, 1, 4, 101, 120))?.media).toBeNull();
  });
});

describe("findClosestGame", () => {
  it("ignores ties, unplayed games and teams that weren't paired", () => {
    const weeks = new Map([
      [2, tiedWeek],
      [3, unplayedWeek],
    ]);
    expect(findClosestGame(weeks, teamsById)).toBeNull();
  });
});

describe("findMediaWinner", () => {
  it("adds up applause over all editions and quotes the winner's most applauded statement", () => {
    const winner = findMediaWinner(
      [edition([card(1, 3, "ok"), card(2, 5, "best", true)]), edition([card(1, 4, "top"), card(2, 1, "meh")])],
      teams
    );
    expect(winner).toMatchObject({ totalLikes: 7, quote: "top" });
    expect(winner?.team.rosterId).toBe(1);
  });

  it("breaks a tie by Zitat der Woche wins", () => {
    const winner = findMediaWinner([edition([card(1, 5, "a"), card(2, 5, "b", true)])], teams);
    expect(winner?.team.rosterId).toBe(2);
  });
});

describe("unlocking", () => {
  it("opens Tuesday 5 Jan 2027, 08:00 Berlin", () => {
    expect(finaleAvailableAt().toISOString()).toBe("2027-01-05T07:00:00.000Z");
    expect(isFinaleUnlocked(new Date("2027-01-05T06:59:59Z"))).toBe(false);
    expect(isFinaleUnlocked(new Date("2027-01-05T07:00:00Z"))).toBe(true);
  });

  it("waits for every game of the championship week", () => {
    const week = FINALE.finalWeek;
    const done = { week, status: "complete" };
    expect(isFinalWeekPlayed([])).toBe(false);
    expect(isFinalWeekPlayed([done, { week, status: "in_game" }])).toBe(false);
    expect(isFinalWeekPlayed([done, { week: week + 1, status: "pre_game" }])).toBe(true);
  });
});

describe("marginInYards", () => {
  it("translates tiny margins only", () => {
    expect(marginInYards(0.2)).toBe("Zwei Yards");
    expect(marginInYards(0.14)).toBeNull();
    expect(marginInYards(3)).toBeNull();
  });
});

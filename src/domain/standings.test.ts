import { describe, expect, it } from "vitest";
import { rankByRecord, rankDivisions } from "./standings";
import type { Team, H2hMap } from "./types";

function team(overrides: Partial<Team>): Team {
  return {
    rosterId: 1,
    ownerId: "u1",
    displayName: "Test",
    teamName: "Test Team",
    avatarUrl: null,
    division: 1,
    wins: 0,
    losses: 0,
    ties: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    weeklyScores: [],
    potentialPointsTotal: 0,
    ...overrides,
  };
}

describe("rankByRecord", () => {
  it("returns every team, not a dropped subset, when the whole group is tied at 0-0-0 with identical pointsFor (a freshly-created, not-yet-started season)", () => {
    const teams = [1, 2, 3, 4].map((id) => team({ rosterId: id, pointsFor: 0 }));
    const h2hMap: H2hMap = {};

    const ranked = rankByRecord(teams, h2hMap);
    expect(ranked).toHaveLength(4);
    expect(new Set(ranked.map((t) => t.rosterId))).toEqual(new Set([1, 2, 3, 4]));
  });
});

describe("rankByRecord tie restarts", () => {
  it("decides the last two of a narrowed tie by their own game, not straight to points for", () => {
    // Four teams tied on overall win%. Games among them:
    //   D beat A, beat B twice, beat C        -> D 4-0 (1.000)
    //   B beat C, lost to D twice             -> B 1-2 (.333)
    //   C lost to B, beat A, lost to D        -> C 1-2 (.333)
    //   A lost to C, lost to D                -> A 0-2 (.000)
    // B and C stay level in that table; B beat C in their own game, so B
    // ranks above C even though C has more points for.
    const teams = [
      team({ rosterId: 1, wins: 7, losses: 5, pointsFor: 1000 }), // A
      team({ rosterId: 2, wins: 7, losses: 5, pointsFor: 1100 }), // B
      team({ rosterId: 3, wins: 7, losses: 5, pointsFor: 1400 }), // C
      team({ rosterId: 4, wins: 7, losses: 5, pointsFor: 900 }), // D
    ];
    const r = (wins: number, losses: number) => ({ wins, losses, ties: 0 });
    const h2hMap: H2hMap = {
      1: { 3: r(0, 1), 4: r(0, 1) },
      2: { 3: r(1, 0), 4: r(0, 2) },
      3: { 1: r(1, 0), 2: r(0, 1), 4: r(0, 1) },
      4: { 1: r(1, 0), 2: r(2, 0), 3: r(1, 0) },
    };
    expect(rankByRecord(teams, h2hMap).map((t) => t.rosterId)).toEqual([4, 2, 3, 1]);
  });

  it("goes to points for when the remaining tied teams split their own games", () => {
    const teams = [
      team({ rosterId: 1, wins: 8, losses: 4, pointsFor: 1000 }),
      team({ rosterId: 2, wins: 8, losses: 4, pointsFor: 1500 }),
      team({ rosterId: 3, wins: 8, losses: 4, pointsFor: 1100 }),
    ];
    const h2hMap: H2hMap = {
      1: { 2: { wins: 1, losses: 0, ties: 0 }, 3: { wins: 1, losses: 0, ties: 0 } },
      2: { 1: { wins: 0, losses: 1, ties: 0 }, 3: { wins: 1, losses: 1, ties: 0 } },
      3: { 1: { wins: 0, losses: 1, ties: 0 }, 2: { wins: 1, losses: 1, ties: 0 } },
    };
    expect(rankByRecord(teams, h2hMap).map((t) => t.rosterId)).toEqual([1, 2, 3]);
  });

  it("cross-division order: points for first, head-to-head only on equal points for", () => {
    const teams = [
      team({ rosterId: 1, wins: 8, losses: 4, pointsFor: 1000 }),
      team({ rosterId: 2, wins: 8, losses: 4, pointsFor: 1200 }),
      team({ rosterId: 3, wins: 8, losses: 4, pointsFor: 1000 }),
    ];
    const h2hMap: H2hMap = {
      1: { 2: { wins: 1, losses: 0, ties: 0 }, 3: { wins: 0, losses: 1, ties: 0 } },
      2: { 1: { wins: 0, losses: 1, ties: 0 } },
      3: { 1: { wins: 1, losses: 0, ties: 0 } },
    };
    // 2 has the most PF despite losing to 1; then 1 vs 3 (equal PF) by their game: 3.
    expect(
      rankByRecord(teams, h2hMap, ["pointsFor", "h2h"]).map((t) => t.rosterId)
    ).toEqual([2, 3, 1]);
  });
});

describe("rankDivisions", () => {
  it("produces full per-division standings (not empty) for an all-tied, scoreless season", () => {
    const teams = [
      team({ rosterId: 1, division: 1 }),
      team({ rosterId: 2, division: 1 }),
      team({ rosterId: 3, division: 1 }),
      team({ rosterId: 4, division: 1 }),
      team({ rosterId: 5, division: 2 }),
      team({ rosterId: 6, division: 2 }),
    ];
    const h2hMap: H2hMap = {};

    const standings = rankDivisions(teams, h2hMap);
    expect(standings).toHaveLength(6);
    // Every division should have exactly one rank-1 and one rank-2 (the
    // playoff-position cutoff), which is what buildPickRaceGroup/
    // determineSeeds downstream rely on never coming up short.
    const rank1Count = standings.filter((s) => s.rank === 1).length;
    const rank2Count = standings.filter((s) => s.rank === 2).length;
    expect(rank1Count).toBe(2);
    expect(rank2Count).toBe(2);
  });
});

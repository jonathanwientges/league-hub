import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { FullStandingsTable } from "./FullStandingsTable";
import type { H2hMap, Team } from "../../domain/types";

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

function teamNamesInOrder() {
  // Each row's team-name link may also render an avatar fallback (initials)
  // inside it, so pull the dedicated name span rather than the link's full
  // textContent.
  return screen
    .getAllByRole("link")
    .map((el) => el.querySelector(".sr-only")?.textContent);
}

describe("FullStandingsTable", () => {
  it("breaks a win% tie by head-to-head record, not array order, when points for is equal", () => {
    // The full table mixes divisions, so it uses the cross-division order
    // (points for, then h2h). Alpha and Bravo are both 5-5-0 with equal PF and
    // Alpha listed first in `teams`, but Bravo beat Alpha head-to-head.
    const alpha = team({ rosterId: 1, teamName: "Alpha", wins: 5, losses: 5, pointsFor: 100 });
    const bravo = team({ rosterId: 2, teamName: "Bravo", wins: 5, losses: 5, pointsFor: 100 });
    const teams = [alpha, bravo];
    const h2hMap: H2hMap = {
      1: { 2: { wins: 0, losses: 1, ties: 0 } },
      2: { 1: { wins: 1, losses: 0, ties: 0 } },
    };

    render(
      <MemoryRouter>
        <FullStandingsTable teams={teams} h2hMap={h2hMap} />
      </MemoryRouter>
    );

    expect(teamNamesInOrder()).toEqual(["Bravo", "Alpha"]);
  });

  it("ranks a win% tie by points for before head-to-head", () => {
    const alpha = team({ rosterId: 1, teamName: "Alpha", wins: 5, losses: 5, pointsFor: 100 });
    const bravo = team({ rosterId: 2, teamName: "Bravo", wins: 5, losses: 5, pointsFor: 120 });
    const teams = [alpha, bravo];
    const h2hMap: H2hMap = {};

    render(
      <MemoryRouter>
        <FullStandingsTable teams={teams} h2hMap={h2hMap} />
      </MemoryRouter>
    );

    expect(teamNamesInOrder()).toEqual(["Bravo", "Alpha"]);
  });
});

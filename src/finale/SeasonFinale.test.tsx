import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Team } from "../domain/types";
import type { FinaleData } from "./finaleData";
import SeasonFinale from "./SeasonFinale";

const team = (rosterId: number, teamName: string) => ({ rosterId, teamName, avatarUrl: null }) as Team;
const alpha = team(1, "Alpha");
const bravo = team(2, "Bravo Zwei");

const data: FinaleData = {
  season: "2026",
  teamCount: 12,
  weekCount: 17,
  highScore: { team: alpha, points: 183.74, week: 1 },
  closestGame: null,
  bestPlayer: null,
  media: { team: bravo, totalLikes: 47, quoteWins: 4, quote: "Wir sind bereit." },
  finalists: [
    { team: alpha, wins: [] },
    { team: bravo, wins: [] },
  ],
  champion: { team: alpha, wins: [] },
  runnerUp: bravo,
  finalScore: { opponent: bravo, pointsFor: 120, pointsAgainst: 110 },
};

const press = (key: string) => {
  act(() => {
    fireEvent.keyDown(window, { key });
  });
};

describe("SeasonFinale", () => {
  it("skips cards without data, seals the champion, and ends on the hall of fame", () => {
    const { unmount } = render(<SeasonFinale data={data} onClose={vi.fn()} />);
    expect(screen.getByText("Das war unsere Saison.")).toBeTruthy();
    press("ArrowRight");
    press("ArrowRight");
    expect(screen.getByText(/holt das Goldene Mikrofon/).textContent).toContain("Bravo Zwei");
    press("ArrowRight");
    press("ArrowRight");
    expect(screen.getByText(/Tippe auf die Karte/)).toBeTruthy();
    press("ArrowRight"); // turns the card over instead of moving on
    expect(screen.getByText(/Glückwunsch/)).toBeTruthy();
    press("ArrowRight");
    expect(screen.getByText("Hall of Fame 2026")).toBeTruthy();
    unmount();
  });

  it("closes on Escape", () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    const { unmount } = render(<SeasonFinale data={data} onClose={onClose} />);
    press("Escape");
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onClose).toHaveBeenCalledOnce();
    unmount();
    vi.useRealTimers();
  });
});

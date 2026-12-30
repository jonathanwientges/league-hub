import { berlinNow, berlinWallClockToUtc } from "../media/berlinTime";

/**
 * The end-of-season story ("Saisonfinale"). It unlocks on the Tuesday after
 * the championship week's Monday night game and stays replayable from the
 * home page until MEDIA_CONFIG.season is moved on to the next year.
 *
 * For a new season, update every value here.
 */
export const FINALE = {
  season: "2026",
  /** NFL week the championship is played in. */
  finalWeek: 17,
  /** Berlin wall-clock time. */
  availableFrom: { year: 2027, month: 1, day: 5, hour: 8 },
} as const;

export const FINALE_PARAM = "finale";
/** In-app path that opens the story even if this device has already seen it. */
export const FINALE_URL = `/?${FINALE_PARAM}=1`;

export function finaleAvailableAt(): Date {
  const { year, month, day, hour } = FINALE.availableFrom;
  return berlinWallClockToUtc(year, month, day, hour);
}

export function isFinaleUnlocked(now: Date = new Date()): boolean {
  return now >= finaleAvailableAt();
}

/** The push goes out on release day only — a later run must never send it. */
export function isFinalePushDue(now: Date = new Date()): boolean {
  const { year, month, day } = FINALE.availableFrom;
  const b = berlinNow(now);
  return isFinaleUnlocked(now) && b.year === year && b.month === month && b.day === day;
}

/** Deliberately without a week: Sleeper may move on to week 18 during release day. */
export const FINALE_PUSH_KEY = `${FINALE.season}-season_finale`;

export const NFL_SCHEDULE_URL = `https://api.sleeper.app/schedule/nfl/regular/${FINALE.season}`;

export interface NflGame {
  week: number;
  status: string;
}

/** True once every NFL game of the championship week is over, i.e. the final can't change hands any more. */
export function isFinalWeekPlayed(games: NflGame[]): boolean {
  const week = games.filter((g) => g.week === FINALE.finalWeek);
  return week.length > 0 && week.every((g) => g.status === "complete");
}

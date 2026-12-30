/**
 * Berlin wall-clock moment the media season ends. From here on nothing in the
 * Media Room opens or notifies any more — no weekly media day, no draft
 * events, no pushes — whatever Sleeper reports. The last edition's Thursday
 * reveal and its voting window still run to their normal end.
 *
 * Deliberately manual: only editing this file starts a new season. See
 * "Starting a new media season" in README.md. `null` = no end set.
 */
export const MEDIA_SEASON_END: { year: number; month: number; day: number; hour: number } | null = {
  year: 2026, month: 12, day: 31, hour: 0, // last media day: Wed 30 Dec 2026 (championship week)
};

export const MEDIA_CONFIG = {
  season: '2026',
  timezone: 'Europe/Berlin',
  mediaDay: { weekday: 3, openHour: 6, closeHour: 24 },  // Wed 06:00–24:00
  revealHour: 6,                                          // Thu 06:00
  votingDurationHours: 24,                                // Thu 06:00 → Fri 06:00
  answerMaxLength: 280,
  thresholds: {
    closeMargin: 5, blowoutMargin: 40,
    streakMin: 3,
    benchOutperformMin: 15,
    starterUnderperform: 5,
    positionGroup: { QB: 15, RB: 8, WR: 7, TE: 4 },
    taxiGood: 5, taxiGreat: 10, taxiAllBad: 3,
  },
  // Pre-season one-time events (src/media/specialEvents.ts) — distinct from
  // the recurring Wed/Thu/Fri weekly cycle above.
  specialEvents: {
    // Opens the moment the app itself unlocks (config/release.ts's
    // RELEASE_DATE_UTC) — no separate date to keep in sync here.
    seasonKickoff: {
      submitClose: { year: 2026, month: 8, day: 25, hour: 23, minute: 59 },
      reveal: { year: 2026, month: 8, day: 26, hour: 6 },
      votingClose: { year: 2026, month: 8, day: 27, hour: 6 },
    },
    // All relative to the league's real draft.start_time from Sleeper.
    preDraft: { openDaysBefore: 3, submitCloseDaysBefore: 2, revealDaysBefore: 1 }, // votingClose = draft start
    postDraft: { openHoursAfter: 3, revealHoursAfter: 24, votingCloseHoursAfter: 48 },
  },
} as const;

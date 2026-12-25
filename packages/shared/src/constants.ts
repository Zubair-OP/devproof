// Values that the pages for readers need too. They are not in the files with the Zod schemas,
// because one import from there would send all of Zod to every reader.

export const COMMENT_MAX = 2000;
export const REPORT_NOTE_MAX = 500;
export const SEARCH_MAX = 100;
export const REPORT_REASONS = ["SPAM", "ABUSIVE", "HARMFUL", "OTHER"] as const;

/** Longer than this is a tab that somebody forgot. */
export const READ_SECONDS_MAX = 3600;

/** How many days the dashboard can show. */
export const ANALYTICS_DAYS = [7, 30, 90] as const;

/** The parts of a post where readers can stop. Each one ends where the next one starts. */
export const STOP_POINTS = [0, 25, 50, 75, 95] as const;

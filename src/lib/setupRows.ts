/**
 * The practice setup card gets one compact row per question so it can count any mix of filters live:
 * [main service, second service, main category, second category, domain, difficulty, study area, bits].
 * Shared by the server page that builds the rows and the client card that reads them.
 */
export type SetupRow = [string, string, string, string, string, "easy" | "medium" | "hard", string, number];
export const SEEN = 1, QUEUED = 2, DUE = 4, FLAGGED = 8;

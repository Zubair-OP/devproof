import { z } from "zod";

/** Longer than this is a tab that somebody forgot. */
export const READ_SECONDS_MAX = 3600;

/** Body of POST /posts/:id/views. The page sends it again while the visitor reads. */
export const recordViewSchema = z.strictObject({
  readSeconds: z.number().int().min(0).max(READ_SECONDS_MAX),
  /** The furthest point of the text that was on the screen, in percent. */
  maxScroll: z.number().int().min(0).max(100),
});
export type RecordViewInput = z.infer<typeof recordViewSchema>;

/** How many days the dashboard can show. */
export const ANALYTICS_DAYS = [7, 30, 90] as const;
export type AnalyticsDays = (typeof ANALYTICS_DAYS)[number];

/** Query of GET /me/analytics. */
export const analyticsQuerySchema = z.object({
  days: z.coerce.number().pipe(z.literal(ANALYTICS_DAYS, "Use 7, 30 or 90 days.")).default(30),
});

/** The parts of a post where readers can stop. Each one ends where the next one starts. */
export const STOP_POINTS = [0, 25, 50, 75, 95] as const;

/** What GET /me/analytics returns. Days are in UTC. */
export interface AuthorAnalytics {
  /** Every day of the period, also those without a view. Oldest first. */
  viewsByDay: { day: string; views: number }[];
  views: number;
  /** Null without views. */
  averageReadSeconds: number | null;
  /** Views whose furthest point was in this part, in the order of STOP_POINTS. */
  stops: { from: number; views: number }[];
  topPosts: TopPost[];
  /** Published posts with a Broken badge now. The period does not change them. */
  brokenPosts: { id: string; title: string; snippets: string[] }[];
}

export interface TopPost {
  id: string;
  slug: string;
  title: string;
  /** An archived post keeps its numbers, but its page is gone. */
  isPublished: boolean;
  views: number;
  averageReadSeconds: number;
  /** The average furthest point, in percent. */
  averageScroll: number;
}

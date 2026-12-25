import { z } from "zod";
import { ANALYTICS_DAYS, READ_SECONDS_MAX } from "../constants.js";

/** Body of POST /posts/:id/views. The page sends it again while the visitor reads. */
export const recordViewSchema = z.strictObject({
  readSeconds: z.number().int().min(0).max(READ_SECONDS_MAX),
  /** The furthest point of the text that was on the screen, in percent. */
  maxScroll: z.number().int().min(0).max(100),
});
export type RecordViewInput = z.infer<typeof recordViewSchema>;

export type AnalyticsDays = (typeof ANALYTICS_DAYS)[number];

/** Query of GET /me/analytics. */
export const analyticsQuerySchema = z.object({
  days: z.coerce.number().pipe(z.literal(ANALYTICS_DAYS, "Use 7, 30 or 90 days.")).default(30),
});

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

import { z } from "zod";
import type { ReportReason } from "./community.js";
import { ROLES, type PublicProfile, type Role } from "./profile.js";

export const REPORT_STATUSES = ["OPEN", "RESOLVED", "DISMISSED"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** Text to look for in the admin lists. Empty means everything. */
export const adminSearchSchema = z
  .string()
  .trim()
  .max(100, "Use 100 characters or fewer.")
  .regex(/^\P{Cc}*$/u, "Use one line of normal text.");

/** Body of PATCH /admin/users/:id. One change at a time, so every change has its own question. */
export const updateUserSchema = z.union(
  [z.strictObject({ role: z.enum(ROLES) }), z.strictObject({ isBanned: z.boolean() })],
  "Send a role or isBanned.",
);
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

/** Body of PATCH /admin/reports/:id. */
export const updateReportSchema = z.strictObject({ status: z.enum(REPORT_STATUSES) });
export type UpdateReportInput = z.infer<typeof updateReportSchema>;

type Person = Pick<PublicProfile, "username" | "displayName">;

export interface AdminUser extends Person {
  id: string;
  avatarUrl: string | null;
  role: Role;
  isBanned: boolean;
  createdAt: string;
  publishedPosts: number;
  comments: number;
}

/** As readers see it or saw it. Drafts are private, also for admins. */
export interface AdminPost {
  id: string;
  slug: string;
  title: string;
  status: "PUBLISHED" | "ARCHIVED";
  publishedAt: string;
  author: Person;
}

export interface AdminComment {
  id: string;
  body: string;
  createdAt: string;
  author: Person;
  post: Pick<AdminPost, "slug" | "title" | "status">;
}

export interface AdminReport {
  id: string;
  reason: ReportReason;
  note: string | null;
  status: ReportStatus;
  createdAt: string;
  reporter: Person;
  /** Exactly one of the two is there. */
  post: AdminPost | null;
  /** The body is null when the comment is deleted but still has replies. */
  comment: (Omit<AdminComment, "body"> & { body: string | null }) | null;
}

/** One page of any admin list, newest first. */
export interface AdminPage<Item> {
  items: Item[];
  nextCursor: string | null;
}

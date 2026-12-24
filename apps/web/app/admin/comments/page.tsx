import type { Metadata } from "next";
import { AdminCommentList } from "@/components/admin/comment-list";

export const metadata: Metadata = { title: "Comments, admin" };

export default function AdminCommentsPage() {
  return (
    <>
      <h1 className="mb-6 text-3xl">Comments</h1>
      <AdminCommentList />
    </>
  );
}

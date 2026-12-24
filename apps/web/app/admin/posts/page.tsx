import type { Metadata } from "next";
import { AdminPostList } from "@/components/admin/post-list";

export const metadata: Metadata = { title: "Posts, admin" };

export default function AdminPostsPage() {
  return (
    <>
      <h1 className="mb-6 text-3xl">Posts</h1>
      <AdminPostList />
    </>
  );
}

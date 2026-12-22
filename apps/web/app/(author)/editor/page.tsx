import type { Metadata } from "next";
import { PostList } from "@/components/editor/post-list";
import { SiteShell } from "@/components/site-shell";

export const metadata: Metadata = { title: "Your posts", robots: { index: false } };

export default function MyPostsPage() {
  return (
    <SiteShell>
      <div className="py-10 sm:py-14">
        <h1 className="mb-8 text-3xl">Your posts</h1>
        <PostList />
      </div>
    </SiteShell>
  );
}

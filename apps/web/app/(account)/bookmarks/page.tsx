import type { Metadata } from "next";
import { BookmarkList } from "@/components/bookmarks/bookmark-list";

export const metadata: Metadata = { title: "Bookmarks", robots: { index: false } };

export default function BookmarksPage() {
  return (
    <div className="py-10 sm:py-14">
      <h1 className="mb-8 text-3xl">Bookmarks</h1>
      <BookmarkList />
    </div>
  );
}

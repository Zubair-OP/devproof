import type { Metadata } from "next";
import { PostEditor } from "@/components/editor/post-editor";

export const metadata: Metadata = { title: "Editor", robots: { index: false } };

export default async function EditorPage({ params }: PageProps<"/editor/[id]">) {
  return <PostEditor id={(await params).id} />;
}

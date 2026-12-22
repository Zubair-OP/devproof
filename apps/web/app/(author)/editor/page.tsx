import type { Metadata } from "next";
import { EditorScreen } from "@/components/editor/editor-screen";
import { PostBody } from "@/components/post/post-body";
import { getPost, toMarkdown } from "@/lib/sample-data";

export const metadata: Metadata = {
  title: "Editor",
  robots: { index: false },
};

// Static version of the editor. Typing, saving and publishing arrive in Phase 3.
export default function EditorPage() {
  const post = getPost("write-a-debounce-function-you-understand");
  if (!post) return null;

  return (
    <EditorScreen
      title={post.title}
      excerpt={post.excerpt}
      tags={post.tags}
      markdown={toMarkdown(post.blocks)}
      preview={<PostBody blocks={post.blocks} />}
    />
  );
}

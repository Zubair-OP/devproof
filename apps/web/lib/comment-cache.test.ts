import type { Comment, CommentThread } from "@devproof/shared";
import { describe, expect, it } from "vitest";
import { addComment, editComment, removeComment, type CommentData } from "./comment-cache";

const author = { username: "sana", displayName: "Sana", avatarUrl: null };
const comment = (id: string): Comment => ({
  id,
  body: id,
  author,
  createdAt: "2026-12-24T00:00:00.000Z",
  isEdited: false,
});
const thread = (id: string, ...replies: string[]): CommentThread => ({
  ...comment(id),
  replies: replies.map(comment),
});
const data = (...pages: CommentThread[][]): CommentData => ({
  pages: pages.map((threads) => ({ threads, total: 5, nextCursor: null })),
  pageParams: pages.map(() => ""),
});
/** Such as "a(b,c) d", with "-" for a deleted comment. */
const shape = ({ pages }: CommentData) =>
  pages.map(({ threads }) =>
    threads
      .map(({ id, author, replies }) => {
        const inside = replies.length > 0 ? `(${replies.map((reply) => reply.id).join()})` : "";
        return `${author ? "" : "-"}${id}${inside}`;
      })
      .join(" "),
  );

describe("comment cache", () => {
  it("puts a new thread first and a reply last", () => {
    const start = data([thread("a", "b")], [thread("c")]);
    expect(shape(addComment(start, comment("new")))).toEqual(["new a(b)", "c"]);
    expect(shape(addComment(start, comment("new"), "a"))).toEqual(["a(b,new)", "c"]);
    expect(addComment(start, comment("new")).pages[0]?.total).toBe(6);
  });

  it("edits a thread or a reply", () => {
    const edited = editComment(data([thread("a", "b", "c")]), "b", "changed");
    expect(edited.pages[0]?.threads[0]?.replies.map(({ body }) => body)).toEqual(["changed", "c"]);
    expect(editComment(edited, "a", "top").pages[0]?.threads[0]?.body).toBe("top");
  });

  it("keeps a deleted comment only while it has replies", () => {
    const one = removeComment(data([thread("a", "b"), thread("c")]), "a");
    expect(shape(one)).toEqual(["-a(b) c"]);
    expect(one.pages[0]?.threads[0]?.body).toBe("");
    expect(shape(removeComment(one, "b"))).toEqual(["c"]);
    expect(shape(removeComment(one, "c"))).toEqual(["-a(b)"]);
  });

  it("does not change the old data, so a failed change can go back", () => {
    const start = data([thread("a", "b")]);
    const copy = structuredClone(start);
    addComment(start, comment("new"), "a");
    editComment(start, "b", "changed");
    removeComment(start, "a");
    expect(start).toEqual(copy);
  });
});

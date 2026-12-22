"use client";

import type { EditorView } from "@codemirror/view";
import { TITLE_MAX, type EditablePost, type UpdatePostInput } from "@devproof/shared";
import { cn } from "cn";
import { HistoryIcon } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { MarkdownInput } from "@/components/editor/markdown-input";
import { PublishDialog } from "@/components/editor/publish-dialog";
import { Toolbar } from "@/components/editor/toolbar";
import { Markdown } from "@/components/post/markdown";
import { ThemeSwitch } from "@/components/theme-switch";
import { Button, buttonVariants } from "@/components/ui/button";
import { api } from "@/lib/api";
import { createAutosave, type SaveStatus } from "@/lib/autosave";
import { postTitle } from "@/lib/posts";

const STATUS_TEXT = { DRAFT: "Draft", PUBLISHED: "Published", ARCHIVED: "Archived" };
const SAVE_TEXT: Record<SaveStatus, string> = {
  saved: "Saved",
  unsaved: "Not saved yet",
  saving: "Saving",
  failed: "Save failed",
};

export function EditorScreen({ initialPost }: { initialPost: EditablePost }) {
  // The draft on the screen. It can be newer than the one on the server.
  const [post, setPost] = useState(initialPost);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  // Small screens show one side at a time. Large screens always show both.
  const [view, setView] = useState<"write" | "preview">("write");
  const editor = useRef<EditorView | null>(null);

  const [autosave] = useState(() =>
    createAutosave<UpdatePostInput>({
      save: (body) => api(`/posts/${initialPost.id}`, { method: "PATCH", body }),
      onStatus: setSaveStatus,
    }),
  );

  // The browser asks before it closes, reloads or leaves the page. The editor is opened and left
  // with full page loads (a, not Link), so this also covers our own links and the Back button.
  useEffect(() => {
    if (saveStatus === "saved") return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // If the author stays, the work is already on its way.
      void autosave.flush();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveStatus, autosave]);

  function change(changes: UpdatePostInput) {
    setPost((current) => ({ ...current, ...changes }));
    autosave.change(changes);
  }

  // Typing stays fast on long posts, because the preview may follow a moment later.
  const previewText = useDeferredValue(post.draftContent);
  const preview = useMemo(() => <Markdown content={previewText} />, [previewText]);

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      {/* Sticky, so "Save failed" stays in view on phones, where the whole page scrolls. */}
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-2 border-b-3 border-foreground bg-background px-5 py-2.5 sm:px-8">
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- see beforeunload above */}
        <a href="/editor" className="flex min-h-11 items-center font-heading text-xl font-bold">
          <span className="sr-only">Your posts, </span>DevProof
        </a>
        <p className="ml-3 font-heading text-sm text-muted-foreground">
          {STATUS_TEXT[post.status]}
        </p>
        <p
          role="status"
          className={cn(
            "border-l pl-2 font-heading text-sm",
            saveStatus === "failed" ? "text-broken" : "text-muted-foreground",
          )}
        >
          {SAVE_TEXT[saveStatus]}
        </p>
        {/* One group, so the buttons move to a second row together on small phones. */}
        <div className="ml-auto flex items-center gap-x-2">
          {saveStatus === "failed" && (
            <Button variant="outline" onClick={() => void autosave.flush()}>
              Save again
            </Button>
          )}
          {post.publishedVersion !== null && (
            <a
              href={`/editor/${post.id}/history`}
              aria-label="Version history"
              title="Version history"
              className={cn(buttonVariants({ variant: "ghost", size: "icon" }))}
            >
              <HistoryIcon aria-hidden />
            </a>
          )}
          <ThemeSwitch />
          <PublishDialog
            post={post}
            onChange={change}
            onSave={autosave.flush}
            // Only the publish fields. The author may have typed more in the meantime.
            onPublished={({ status, slug, publishedAt, publishedVersion }) =>
              setPost((current) => ({ ...current, status, slug, publishedAt, publishedVersion }))
            }
          />
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col outline-none lg:grid lg:grid-cols-2"
      >
        <h1 className="sr-only">Edit post</h1>
        <div role="group" aria-label="View" className="flex gap-6 border-b px-5 sm:px-8 lg:hidden">
          <ViewButton active={view === "write"} onClick={() => setView("write")}>
            Write
          </ViewButton>
          <ViewButton active={view === "preview"} onClick={() => setView("preview")}>
            Preview
          </ViewButton>
        </div>

        <section
          aria-label="Write"
          className={`flex min-h-0 min-w-0 flex-1 flex-col lg:flex lg:border-r ${view === "write" ? "" : "hidden"}`}
        >
          <label htmlFor="title" className="sr-only">
            Title
          </label>
          <textarea
            id="title"
            rows={1}
            maxLength={TITLE_MAX}
            placeholder="Post title"
            value={post.title}
            // A title is one line. A pasted line break becomes a space.
            onChange={(event) => change({ title: event.target.value.replace(/\s/g, " ") })}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              editor.current?.focus();
            }}
            className="field-sizing-content w-full resize-none bg-transparent px-5 pt-6 pb-3 font-heading text-2xl font-bold tracking-tight -outline-offset-2 placeholder:text-muted-foreground sm:px-8 lg:text-3xl"
          />
          <Toolbar viewRef={editor} />
          <MarkdownInput
            initialValue={initialPost.draftContent}
            onChange={(draftContent) => change({ draftContent })}
            viewRef={editor}
          />
        </section>

        <section
          aria-label="Preview"
          tabIndex={0}
          className={`min-h-0 min-w-0 flex-1 overflow-y-auto px-5 py-6 -outline-offset-2 sm:px-8 lg:block ${view === "preview" ? "" : "hidden"}`}
        >
          <p className="mb-6 font-heading text-3xl leading-tight font-bold tracking-tight text-balance break-words">
            {postTitle(post.title)}
          </p>
          {previewText.trim() ? (
            preview
          ) : (
            <p className="text-muted-foreground">Your post appears here while you write.</p>
          )}
        </section>
      </main>
    </div>
  );
}

function ViewButton(props: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={props.active}
      onClick={props.onClick}
      className="-mb-px min-h-11 border-b-3 border-transparent font-heading text-[1rem] font-semibold text-muted-foreground -outline-offset-2 aria-pressed:border-primary aria-pressed:text-foreground"
    >
      {props.children}
    </button>
  );
}

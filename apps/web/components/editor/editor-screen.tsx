"use client";

import {
  BoldIcon,
  CodeIcon,
  HeadingIcon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  PlayIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { PublishDialog } from "@/components/editor/publish-dialog";
import { NotReadyButton } from "@/components/not-ready-button";
import { ThemeSwitch } from "@/components/theme-switch";

const tools = [
  { label: "Heading", Icon: HeadingIcon },
  { label: "Bold", Icon: BoldIcon },
  { label: "Italic", Icon: ItalicIcon },
  { label: "Link", Icon: LinkIcon },
  { label: "Code", Icon: CodeIcon },
  { label: "Image", Icon: ImageIcon },
];

interface EditorScreenProps {
  title: string;
  excerpt: string;
  tags: string[];
  markdown: string;
  /** Rendered on the server and passed in, because code highlighting runs there. */
  preview: ReactNode;
}

export function EditorScreen({ title, excerpt, tags, markdown, preview }: EditorScreenProps) {
  // Small screens show one side at a time. Large screens always show both.
  const [view, setView] = useState<"write" | "preview">("write");

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <header className="flex flex-wrap items-center gap-x-2 border-b-3 border-foreground px-5 py-2.5 sm:px-8">
        <Link href="/" className="flex min-h-11 items-center font-heading text-xl font-bold">
          DevProof
        </Link>
        <p className="mr-auto ml-3 font-heading text-sm text-muted-foreground">Draft</p>
        <ThemeSwitch />
        <PublishDialog excerpt={excerpt} tags={tags} />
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
          className={`flex min-h-0 flex-1 flex-col lg:flex lg:border-r ${view === "write" ? "" : "hidden"}`}
        >
          <label htmlFor="title" className="sr-only">
            Title
          </label>
          <textarea
            id="title"
            readOnly
            rows={1}
            defaultValue={title}
            className="field-sizing-content w-full resize-none bg-transparent px-5 pt-6 pb-3 font-heading text-2xl font-bold tracking-tight -outline-offset-2 sm:px-8 lg:text-3xl"
          />
          <div
            role="group"
            aria-label="Formatting"
            className="flex flex-wrap items-center border-y px-2.5 py-1 sm:px-5.5"
          >
            {tools.map(({ label, Icon }) => (
              <NotReadyButton
                key={label}
                variant="ghost"
                size="icon"
                aria-label={label}
                title={label}
              >
                <Icon aria-hidden />
              </NotReadyButton>
            ))}
            <NotReadyButton variant="ghost" className="px-3">
              <PlayIcon aria-hidden />
              Runnable code
            </NotReadyButton>
          </div>
          <label htmlFor="markdown" className="sr-only">
            Post in Markdown
          </label>
          <textarea
            id="markdown"
            readOnly
            defaultValue={markdown}
            spellCheck={false}
            className="min-h-[60dvh] w-full flex-1 resize-none bg-transparent px-5 py-5 font-mono text-sm -outline-offset-2 sm:px-8 lg:min-h-0"
          />
        </section>

        <section
          aria-label="Preview"
          tabIndex={0}
          className={`min-h-0 flex-1 overflow-y-auto px-5 py-6 -outline-offset-2 sm:px-8 lg:block ${view === "preview" ? "" : "hidden"}`}
        >
          <p className="mb-6 text-3xl leading-tight font-bold font-heading tracking-tight text-balance">
            {title}
          </p>
          {preview}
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

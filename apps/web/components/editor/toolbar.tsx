"use client";

import type { EditorView } from "@codemirror/view";
import {
  BoldIcon,
  CodeIcon,
  HeadingIcon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  PlayIcon,
} from "lucide-react";
import type { RefObject } from "react";
import {
  insertCode,
  insertImage,
  insertLink,
  toggleHeading,
  toggleWrap,
} from "@/components/editor/format";
import { ImageButton } from "@/components/editor/image-button";
import { NotReadyButton } from "@/components/not-ready-button";
import { Button } from "@/components/ui/button";

const tools = [
  { label: "Heading", Icon: HeadingIcon, action: toggleHeading },
  { label: "Bold", Icon: BoldIcon, action: toggleWrap("**", "bold text") },
  { label: "Italic", Icon: ItalicIcon, action: toggleWrap("_", "italic text") },
  { label: "Link", Icon: LinkIcon, action: insertLink },
  { label: "Code", Icon: CodeIcon, action: insertCode },
];

export function Toolbar({ viewRef }: { viewRef: RefObject<EditorView | null> }) {
  function run(action: (view: EditorView) => boolean) {
    const view = viewRef.current;
    if (!view) return;
    action(view);
    view.focus();
  }

  return (
    <div
      role="group"
      aria-label="Formatting"
      className="flex flex-wrap items-center border-y px-2.5 py-1 sm:px-5.5"
    >
      {tools.map(({ label, Icon, action }) => (
        <Button
          key={label}
          variant="ghost"
          size="icon"
          aria-label={label}
          title={label}
          onClick={() => run(action)}
        >
          <Icon aria-hidden />
        </Button>
      ))}
      <ImageButton
        variant="ghost"
        size="icon"
        aria-label="Image"
        title="Image"
        onUploaded={(url) => run(insertImage(url))}
      >
        <ImageIcon aria-hidden />
      </ImageButton>
      {/* Phase 5 */}
      <NotReadyButton variant="ghost" className="px-3">
        <PlayIcon aria-hidden />
        Runnable code
      </NotReadyButton>
    </div>
  );
}

"use client";

import { markdown } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView, keymap, placeholder } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { minimalSetup } from "codemirror";
import { useEffect, useRef, type RefObject } from "react";
import { toggleWrap } from "@/components/editor/format";
import { formatErrors } from "@/components/editor/format-errors";

// Design tokens instead of fixed colors, so it fits light and dark mode.
const theme = EditorView.theme({
  "&": { height: "100%", backgroundColor: "transparent", color: "var(--foreground)" },
  "&.cm-focused": { outline: "2px solid var(--primary)", outlineOffset: "-2px" },
  ".cm-scroller": { fontFamily: "var(--font-jetbrains), monospace", lineHeight: "1.6" },
  ".cm-content": {
    padding: "1.25rem 0",
    caretColor: "var(--foreground)",
    fontVariantLigatures: "none",
  },
  ".cm-line": { padding: "0 clamp(1.25rem, 4vw, 2rem)" },
  ".cm-cursor": { borderLeftColor: "var(--foreground)" },
  ".cm-placeholder": { color: "var(--muted-foreground)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
    { backgroundColor: "color-mix(in srgb, var(--primary) 25%, transparent)" },
});

const colors = HighlightStyle.define([
  { tag: tags.heading, fontWeight: "bold" },
  { tag: tags.strong, fontWeight: "bold" },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: [tags.link, tags.url], color: "var(--primary)" },
  { tag: tags.monospace, color: "var(--working)" },
  { tag: [tags.processingInstruction, tags.labelName], color: "var(--muted-foreground)" },
]);

interface MarkdownInputProps {
  /** Only read once. After that CodeMirror holds the text. */
  initialValue: string;
  onChange: (value: string) => void;
  /** Lets the toolbar change the text. */
  viewRef: RefObject<EditorView | null>;
}

export function MarkdownInput({ initialValue, onChange, viewRef }: MarkdownInputProps) {
  const parent = useRef<HTMLDivElement>(null);
  const startValue = useRef(initialValue);
  const latestOnChange = useRef(onChange);
  useEffect(() => {
    latestOnChange.current = onChange;
  });

  useEffect(() => {
    if (!parent.current) return;
    const view = new EditorView({
      parent: parent.current,
      doc: startValue.current,
      extensions: [
        // Our keys come first. Tab is not used, so keyboard users can always leave the editor.
        keymap.of([
          { key: "Mod-b", run: toggleWrap("**", "bold text") },
          { key: "Mod-i", run: toggleWrap("_", "italic text") },
        ]),
        minimalSetup,
        markdown(),
        syntaxHighlighting(colors),
        theme,
        formatErrors,
        EditorView.lineWrapping,
        placeholder("Write your post in Markdown"),
        EditorView.contentAttributes.of({ "aria-label": "Post in Markdown", spellcheck: "true" }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) latestOnChange.current(update.state.doc.toString());
        }),
      ],
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, [viewRef]);

  return <div ref={parent} className="min-h-[60dvh] flex-1 text-sm lg:min-h-0" />;
}

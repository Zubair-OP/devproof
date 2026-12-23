import { javascript } from "@codemirror/lang-javascript";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { minimalSetup } from "codemirror";

// The same spacing and colors as CodeText, so nothing moves when the editor takes its place.
const theme = EditorView.theme({
  "&": { backgroundColor: "transparent", color: "var(--code-foreground)" },
  "&.cm-focused": { outline: "2px solid var(--primary)", outlineOffset: "-2px" },
  ".cm-scroller": { fontFamily: "var(--font-jetbrains), monospace", lineHeight: "1.6" },
  ".cm-content": {
    padding: "1rem 0",
    caretColor: "var(--foreground)",
    fontVariantLigatures: "none",
  },
  ".cm-line": { padding: "0 1.125rem" },
  ".cm-cursor": { borderLeftColor: "var(--foreground)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground":
    { backgroundColor: "color-mix(in srgb, var(--primary) 25%, transparent)" },
});

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword], color: "var(--code-token-keyword)" },
  { tag: [tags.string, tags.special(tags.string)], color: "var(--code-token-string)" },
  { tag: tags.comment, color: "var(--code-token-comment)" },
]);

/** Tab is not used, so keyboard users can always leave the editor. */
export function createCodeEditor(parent: HTMLElement, code: string, label: string): EditorView {
  return new EditorView({
    parent,
    doc: code,
    extensions: [
      minimalSetup,
      javascript(),
      syntaxHighlighting(colors),
      theme,
      EditorView.contentAttributes.of({ "aria-label": label }),
    ],
  });
}

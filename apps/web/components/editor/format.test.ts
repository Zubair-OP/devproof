import { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { expect, it } from "vitest";
import {
  insertCode,
  insertImage,
  insertLink,
  insertRunnable,
  toggleHeading,
  toggleWrap,
} from "@/components/editor/format";

/** Runs an action. « and » mark the selection in both texts. */
function run(action: (view: EditorView) => boolean, marked: string): string {
  const from = marked.indexOf("«");
  const to = marked.indexOf("»") - 1;
  const doc = marked.replace(/[«»]/g, "");
  let state = EditorState.create({ doc, selection: { anchor: from, head: to } });
  // The actions only need these two parts of a view, so no browser is needed.
  const view = {
    get state() {
      return state;
    },
    dispatch: (spec: object) => (state = state.update(spec).state),
  };
  action(view as unknown as EditorView);
  const text = state.doc.toString();
  const { from: start, to: end } = state.selection.main;
  return `${text.slice(0, start)}«${text.slice(start, end)}»${text.slice(end)}`;
}

const bold = toggleWrap("**", "bold text");

it.each([
  ["bold on", bold, "a «b» c", "a **«b»** c"],
  ["bold off", bold, "a **«b»** c", "a «b» c"],
  ["bold without a selection", bold, "a «»", "a **«bold text»**"],
  ["heading on", toggleHeading, "one\ntw«»o", "one\n## tw«»o"],
  ["heading off", toggleHeading, "### tw«»o", "tw«»o"],
  ["link", insertLink, "see «this»", "see [this](«https://»)"],
  ["code in a line", insertCode, "«x»", "`«x»`"],
  ["code block", insertCode, "a «x\ny»", "a \n\n```js\n«x\ny»\n```"],
  [
    "runnable code",
    insertRunnable,
    "a\n«»",
    'a\n```js run name=«example»\nconsole.log("Hello");\n```',
  ],
  [
    "a second runnable block from a selection",
    insertRunnable,
    "```js run name=example\n1\n```\n«two()»",
    "```js run name=example\n1\n```\n```js run name=«example-2»\ntwo()\n```",
  ],
  ["image on an empty line", insertImage("u"), "a\n«»\nb", "a\n![«Describe the image»](u)\nb"],
  ["image before a heading", insertImage("u"), "«»## H", "![«Describe the image»](u)\n\n## H"],
])("%s", (_name, action, before, after) => {
  expect(run(action, before)).toBe(after);
});

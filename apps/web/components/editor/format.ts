import type { EditorView } from "@codemirror/view";

// Toolbar actions. Each one changes the text, keeps a useful selection and returns true,
// which tells CodeMirror that the key was handled.
type Action = (view: EditorView) => boolean;

/** Puts marks around the selection, or removes them when they are already there. */
export function toggleWrap(mark: string, placeholder: string): Action {
  return (view) => {
    const { from, to } = view.state.selection.main;
    const { doc } = view.state;
    const before = doc.sliceString(Math.max(0, from - mark.length), from);
    const after = doc.sliceString(to, to + mark.length);

    if (from !== to && before === mark && after === mark) {
      view.dispatch({
        changes: [
          { from: from - mark.length, to: from },
          { from: to, to: to + mark.length },
        ],
      });
      return true;
    }
    const text = doc.sliceString(from, to) || placeholder;
    return replace(view, mark + text + mark, mark.length, text.length);
  };
}

/** One line becomes `code`. More lines become a code block. */
export const insertCode: Action = (view) => {
  const { from, to } = view.state.selection.main;
  const text = view.state.sliceDoc(from, to);
  if (!text.includes("\n")) return toggleWrap("`", "code")(view);
  return replaceWithBlock(view, `\`\`\`js\n${text}\n\`\`\``, 6, text.length);
};

/** Adds a block that readers can run, and selects its name, because every name is used only once. */
export const insertRunnable: Action = (view) => {
  const { from, to } = view.state.selection.main;
  const code = view.state.sliceDoc(from, to) || 'console.log("Hello");';
  const usedNames = new Set(view.state.doc.toString().match(/(?<=\bname=)\S+/g));
  let name = "example";
  for (let number = 2; usedNames.has(name); number++) name = `example-${number}`;
  const start = "```js run name=";
  return replaceWithBlock(view, `${start}${name}\n${code}\n\`\`\``, start.length, name.length);
};

export const insertLink: Action = (view) => {
  const { from, to } = view.state.selection.main;
  const text = view.state.sliceDoc(from, to) || "link text";
  const url = "https://";
  return replace(view, `[${text}](${url})`, text.length + 3, url.length);
};

/** Turns the current line into a heading, or back into text. */
export const toggleHeading: Action = (view) => {
  const line = view.state.doc.lineAt(view.state.selection.main.from);
  const marks = /^#{1,6} /.exec(line.text)?.[0] ?? "";
  view.dispatch({
    changes: { from: line.from, to: line.from + marks.length, insert: marks ? "" : "## " },
  });
  return true;
};

export const insertImage = (url: string): Action => {
  const alt = "Describe the image";
  return (view) => replaceWithBlock(view, `![${alt}](${url})`, 2, alt.length);
};

/** Like replace, with empty lines around it, so it cannot break a heading on the same line. */
function replaceWithBlock(view: EditorView, text: string, selectAt: number, selectLength: number) {
  const { from, to } = view.state.selection.main;
  const { doc } = view.state;
  const before = doc.sliceString(doc.lineAt(from).from, from).trim() ? "\n\n" : "";
  const after = doc.sliceString(to, doc.lineAt(to).to).trim() ? "\n\n" : "";
  return replace(view, before + text + after, before.length + selectAt, selectLength);
}

/** Replaces the selection and selects a part of the new text, so typing overwrites it. */
function replace(view: EditorView, text: string, selectAt: number, selectLength: number): boolean {
  const { from, to } = view.state.selection.main;
  view.dispatch({
    changes: { from, to, insert: text },
    selection: { anchor: from + selectAt, head: from + selectAt + selectLength },
    scrollIntoView: true,
  });
  return true;
}

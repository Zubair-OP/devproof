import { parseSnippets, type SnippetError } from "@devproof/shared";
import { StateEffect, StateField, type EditorState } from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin, WidgetType } from "@codemirror/view";

// Shows the problems of runnable blocks right under their line. The API uses the same parser when
// the author publishes, so a post without errors here is accepted there.

/** The check waits until typing stops, so half written options do not flash an error. */
const DELAY = 600;

class ErrorWidget extends WidgetType {
  constructor(readonly message: string) {
    super();
  }
  // Without this, every check would draw the same message again.
  override eq(other: ErrorWidget) {
    return other.message === this.message;
  }
  override toDOM() {
    const element = document.createElement("div");
    element.className = "cm-format-error";
    element.setAttribute("role", "status");
    element.textContent = `Error: ${this.message}`;
    return element;
  }
}

function toDecorations(state: EditorState, errors: SnippetError[]) {
  return Decoration.set(
    errors.map(({ line, message }) =>
      Decoration.widget({ widget: new ErrorWidget(message), block: true, side: 1 }).range(
        state.doc.line(Math.min(line, state.doc.lines)).to,
      ),
    ),
    true,
  );
}

const check = (state: EditorState) =>
  toDecorations(state, parseSnippets(state.doc.toString()).errors);

const checked = StateEffect.define();

const errorField = StateField.define({
  create: check,
  update(errors, transaction) {
    if (transaction.effects.some((effect) => effect.is(checked))) return check(transaction.state);
    return errors.map(transaction.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

const checkLater = ViewPlugin.define((view) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    update(update) {
      if (!update.docChanged) return;
      clearTimeout(timer);
      timer = setTimeout(() => view.dispatch({ effects: checked.of(null) }), DELAY);
    },
    destroy: () => clearTimeout(timer),
  };
});

const theme = EditorView.theme({
  ".cm-format-error": {
    margin: "0.25rem clamp(1.25rem, 4vw, 2rem)",
    padding: "0.25rem 0.75rem",
    borderLeft: "3px solid var(--broken)",
    color: "var(--broken)",
    fontFamily: "var(--font-bricolage), sans-serif",
  },
});

export const formatErrors = [errorField, checkLater, theme];

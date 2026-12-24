"use client";

import type { EditorView } from "@codemirror/view";
import { PlayIcon, RotateCcwIcon, SquareIcon } from "lucide-react";
import type { SnippetState } from "@devproof/shared";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CopyButton } from "@/components/post/copy-button";
import { CheckPanel } from "@/components/snippet/check-panel";
import { RunConsole } from "@/components/snippet/run-console";
import { IDLE, isActive, LOADING, nextState, type RunState } from "@/components/snippet/run-state";
import { Button } from "@/components/ui/button";
import { runInSandbox } from "@/lib/sandbox";

interface RunnableBlockProps {
  name: string;
  /** The code of the author. Changes by the reader stay in the browser and are never saved. */
  code: string;
  packages: string[];
  /** The last daily check. The editor preview has none, because it shows a draft. */
  check?: SnippetState;
  /** The colored code. It stays when the editor cannot load, so the code is always readable. */
  children: ReactNode;
}

export function RunnableBlock({ name, code, packages, check, children }: RunnableBlockProps) {
  const figure = useRef<HTMLElement>(null);
  const editorParent = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const stopRun = useRef(() => {});
  const [hasEditor, setHasEditor] = useState(false);
  const [run, setRun] = useState<RunState>(IDLE);

  // The editor loads when the block comes near the screen. The sandbox waits for Run.
  useEffect(() => {
    let isCurrent = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        import("@/components/snippet/code-editor")
          .then(({ createCodeEditor }) => {
            if (!isCurrent || !editorParent.current) return;
            editor.current = createCodeEditor(editorParent.current, code, `Code: ${name}.js`);
            setHasEditor(true);
          })
          .catch(() => {}); // The code of the author stays on the page and can still run.
      },
      { rootMargin: "300px" },
    );
    if (figure.current) observer.observe(figure.current);

    // In the preview the author can change the code at any time. Then the block starts again.
    return () => {
      isCurrent = false;
      observer.disconnect();
      stopRun.current();
      editor.current?.destroy();
      editor.current = null;
      setHasEditor(false);
      setRun(IDLE);
    };
  }, [code, name]);

  const currentCode = () => editor.current?.state.doc.toString() ?? code;

  function start() {
    stopRun.current();
    setRun(LOADING);
    stopRun.current = runInSandbox({ name, code: currentCode(), packages }, (event) =>
      setRun((state) => nextState(state, event)),
    );
  }

  function stop() {
    stopRun.current();
    setRun((state) => ({ ...state, status: "stopped" }));
  }

  function reset() {
    stopRun.current();
    setRun(IDLE);
    const view = editor.current;
    view?.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } });
  }

  return (
    <figure ref={figure} className="min-w-0 overflow-hidden rounded-sm border bg-muted">
      <figcaption className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-b py-1.5 pr-2 pl-4.5">
        <span className="min-w-0 font-mono text-sm break-words text-muted-foreground">
          {name}.js
        </span>
        {packages.length > 0 && (
          <span className="min-w-0 font-mono text-sm break-words text-muted-foreground">
            Uses {packages.join(", ")}
          </span>
        )}
        <span className="ml-auto flex gap-2">
          {/* One button for both, so keyboard focus stays on it. */}
          <Button size="sm" onClick={isActive(run) ? stop : start}>
            {isActive(run) ? <SquareIcon aria-hidden /> : <PlayIcon aria-hidden />}
            {isActive(run) ? "Stop" : "Run"}
            <span className="sr-only"> {name}</span>
          </Button>
          <Button size="sm" variant="ghost" className="px-2.5" onClick={reset}>
            <RotateCcwIcon aria-hidden />
            Reset
            <span className="sr-only"> {name}</span>
          </Button>
          <CopyButton text={currentCode} />
        </span>
      </figcaption>
      {!hasEditor && (
        <pre
          tabIndex={0}
          role="region"
          aria-label={`Code: ${name}.js`}
          className="overflow-x-auto px-4.5 py-4 font-mono text-sm -outline-offset-2"
        >
          {children}
        </pre>
      )}
      <div ref={editorParent} className="text-sm" />
      <RunConsole run={run} />
      {check && <CheckPanel snippet={check} />}
    </figure>
  );
}

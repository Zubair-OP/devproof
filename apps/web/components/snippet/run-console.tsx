import { cn } from "cn";
import type { ReactNode } from "react";
import type { RunState, RunStatus } from "@/components/snippet/run-state";
import { MAX_LINES } from "@/lib/sandbox-boot";

const STATUS_TEXT: Record<RunStatus, string> = {
  idle: "",
  loading: "Loading the sandbox",
  running: "Running",
  finished: "Finished",
  error: "Stopped with an error",
  failed: "The sandbox failed to load",
  timeout: "Stopped after 10 seconds",
  stopped: "Stopped",
};

/** The word before a line, because color alone is not enough. "TypeError: x" already has one. */
function prefix({ level, text }: RunState["lines"][number]) {
  if (level === "log" || /^\w*Error\b/.test(text)) return "";
  return level === "warn" ? "Warning: " : "Error: ";
}

/** Everything the code printed, and what happened to it. */
export function RunConsole({ run: { status, lines } }: { run: RunState }) {
  const isProblem = status === "error" || status === "failed" || status === "timeout";
  return (
    <div className={cn(status !== "idle" && "border-t-3 border-foreground bg-background")}>
      {/* It is always on the page, because a live region has to exist before its text changes. */}
      <p
        role="status"
        className={cn(
          "font-heading text-sm font-semibold",
          status === "idle" ? "sr-only" : "px-4.5 pt-3",
          isProblem ? "text-broken" : "text-muted-foreground",
        )}
      >
        {STATUS_TEXT[status]}
      </p>
      {status !== "idle" && (
        <div
          role="log"
          aria-label="Console"
          tabIndex={0}
          className="max-h-80 overflow-auto px-4.5 pt-1 pb-3 font-mono text-sm -outline-offset-2"
        >
          {lines.map((line, index) => (
            <p
              key={index}
              className={cn(
                "min-h-[1.6em] break-words whitespace-pre-wrap",
                line.level === "error" && "text-broken",
              )}
            >
              <span className="font-bold">{prefix(line)}</span>
              {line.text}
            </p>
          ))}
          {lines.length >= MAX_LINES && <Note>Only the first {MAX_LINES} lines are shown.</Note>}
          {status === "finished" && lines.length === 0 && <Note>The code printed nothing.</Note>}
          {status === "failed" && (
            <Note>You can still read and copy the code. Press Run to try again.</Note>
          )}
        </div>
      )}
    </div>
  );
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="font-heading text-muted-foreground">{children}</p>
);

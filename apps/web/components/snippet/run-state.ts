import type { SandboxEvent } from "@/lib/sandbox";
import { MAX_LINES } from "@/lib/sandbox-boot";

export type RunStatus =
  "idle" | "loading" | "running" | "finished" | "error" | "failed" | "timeout" | "stopped";

export interface RunState {
  status: RunStatus;
  lines: { level: "log" | "warn" | "error"; text: string }[];
}

export const IDLE: RunState = { status: "idle", lines: [] };
export const LOADING: RunState = { status: "loading", lines: [] };

export const isActive = ({ status }: RunState) => status === "loading" || status === "running";

/** What the reader sees after a message from the sandbox. */
export function nextState(state: RunState, event: SandboxEvent): RunState {
  switch (event.type) {
    case "started":
      return { ...state, status: "running" };
    case "finished":
      // An error can arrive before the end, for example from a promise. It must stay visible.
      return state.status === "error" ? state : { ...state, status: "finished" };
    case "log":
      // The sandbox has the same limit, but its messages cannot be trusted.
      if (state.lines.length >= MAX_LINES) return state;
      return { ...state, lines: [...state.lines, { level: event.level, text: event.text }] };
    case "error":
      return {
        status: "error",
        lines: [...state.lines.slice(0, MAX_LINES), { level: "error", text: errorText(event) }],
      };
    default:
      return { ...state, status: event.type };
  }
}

function errorText({ text, line }: { text: string; line: number | null }): string {
  // Each browser has its own words for an import that is not in the packages list.
  const missing = /(?:specifier|module name,?)\s*["'“](.+?)["'”]/i.exec(text)?.[1];
  if (missing) return `The package "${missing}" is not in the packages list of this block.`;
  return line ? `${text} (line ${line})` : text;
}

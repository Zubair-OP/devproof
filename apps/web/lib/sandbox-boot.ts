// The script that starts inside the sandbox frame, before the code of the author.
//
// Sandpack would send the code through an old version of Babel, which does not know "?.", "??",
// 10n or await at the top level. So this script gives the code to the browser as a normal module.
// Packages come from esm.sh, which turns npm packages into modules for the browser.

const CDN = "https://esm.sh";
/** The console.log formatting of Node.js, so readers see what the daily check sees. */
const NODE_FORMAT = `${CDN}/node-inspect-extracted@3.3.6`;

export const MAX_LINES = 200;
const MAX_LINE_LENGTH = 10_000;
/** A loop may block the frame for this long. See guard-loops.ts */
const LOOP_SECONDS = 3;

export type SandboxMessage =
  | { type: "started" }
  | { type: "finished" }
  | { type: "log"; level: "log" | "warn" | "error"; text: string }
  | { type: "error"; text: string; line: number | null }
  | { type: "failed" };

export interface SandboxCode {
  name: string;
  code: string;
  packages: string[];
}

export function createBootScript({ name, code, packages }: SandboxCode): string {
  // The second entry is for imports such as "lodash/debounce".
  const imports = Object.fromEntries(
    packages.flatMap((item) => [
      [item, `${CDN}/${item}`],
      [`${item}/`, `${CDN}/${item}/`],
    ]),
  );
  // It stays on the first line of the code, so the line numbers in errors are right. The await gives
  // the browser time to send "started" before an endless loop can block the frame.
  const source = `await __devproof.start(); ${code}\n;__devproof.finish();`;

  return `
const send = (message) => parent.postMessage({ source: "devproof", ...message }, "*");
const fileName = ${JSON.stringify(`${name}.js`)};
const clean = (text) => text.replace(/blob:[^\\s)]+?(?=:\\d+:\\d+)/g, fileName);

const map = document.createElement("script");
map.type = "importmap";
map.textContent = ${JSON.stringify(JSON.stringify({ imports }))};
document.head.append(map);

import(${JSON.stringify(NODE_FORMAT)}).then(({ format }) => {
  let count = 0;
  const print = (level) => (...values) => {
    if (++count > ${MAX_LINES}) return;
    send({ type: "log", level, text: clean(format(...values)).slice(0, ${MAX_LINE_LENGTH}) });
  };
  for (const method of ["log", "info", "debug", "dir", "table", "group"]) console[method] = print("log");
  for (const method of ["error", "trace"]) console[method] = print("error");
  console.warn = print("warn");
  console.assert = (isTrue, ...values) => isTrue || console.error("Assertion failed", ...values);

  const fail = (text, line) => send({ type: "error", text: clean(text).slice(0, ${MAX_LINE_LENGTH}), line });
  // The first place in the stack that is in the code of the author, and not in this script.
  const lineOf = (error) => Number(/blob:[^\\s)]+?:(\\d+):\\d+/.exec(error?.stack)?.[1]) || null;
  addEventListener("error", ({ message, error, filename, lineno }) => {
    const ownLine = filename.startsWith("blob:") ? lineno : null;
    fail(message.replace(/^Uncaught (exception: )?/, ""), lineOf(error) ?? ownLine);
  });
  addEventListener("unhandledrejection", ({ reason }) => {
    fail(reason instanceof Error ? String(reason) : format(reason), lineOf(reason));
  });

  let loopStart = 0;
  window.__devproof = {
    guard: () => {
      if (!loopStart) {
        loopStart = performance.now();
        // Only runs when the code lets the browser breathe, so a slow but healthy loop is fine.
        setTimeout(() => (loopStart = 0));
      } else if (performance.now() - loopStart > ${LOOP_SECONDS * 1000}) {
        throw new Error("This loop ran for more than ${LOOP_SECONDS} seconds without a break.");
      }
    },
    start: () => {
      send({ type: "started" });
      return new Promise((resolve) => setTimeout(resolve));
    },
    finish: () => send({ type: "finished" }),
  };
  const script = document.createElement("script");
  script.type = "module";
  script.src = URL.createObjectURL(new Blob([${JSON.stringify(source)}], { type: "text/javascript" }));
  script.onerror = () => fail("An import did not load. The package may not exist, or it may not work in a browser.", null);
  document.head.append(script);
}, () => send({ type: "failed" }));
`;
}

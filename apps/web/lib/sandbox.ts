import { createBootScript, type SandboxCode, type SandboxMessage } from "@/lib/sandbox-boot";

/** Loading includes the packages, which can be slow on a phone. */
const LOAD_LIMIT = 30_000;
/** The same limit as the daily check. */
const RUN_LIMIT = 10_000;

export type SandboxEvent = SandboxMessage | { type: "timeout" } | { type: "stopped" };

/** Ends the run before. All frames share one browser process, so a loop in one would block others. */
let endCurrentRun = () => {};

/**
 * Runs code in a new hidden frame from another site, so it can never read our page, cookies or
 * login. A new frame for each run also means that nothing is left over from the run before.
 * Only one run is active on a page. Returns a function that stops this one.
 */
export function runInSandbox(input: SandboxCode, onEvent: (event: SandboxEvent) => void) {
  endCurrentRun();
  const frame = document.createElement("iframe");
  frame.hidden = true;
  frame.title = "Code sandbox";
  // No popups, dialogs, forms or downloads. "allow-same-origin" is the origin of the sandbox site.
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin");

  let destroyClient = () => {};
  let isStarted = false;
  let isFinished = false;
  let isStopped = false;
  let timer = setTimeout(() => end({ type: "failed" }), LOAD_LIMIT);

  function stop() {
    // A second stop must not touch the run that came after this one.
    if (isStopped) return;
    isStopped = true;
    clearTimeout(timer);
    endCurrentRun = () => {};
    window.removeEventListener("message", receive);
    destroyClient();
    frame.remove();
  }

  function end(event: SandboxEvent) {
    stop();
    onEvent(event);
  }

  function receive({ source, data }: MessageEvent) {
    if (source !== frame.contentWindow || data?.source !== "devproof") return;
    const message = data as SandboxMessage;
    if (message.type === "failed") return end(message);
    if (message.type === "started") {
      if (isStarted) return;
      isStarted = true;
      clearTimeout(timer);
      // Finished code may still have timers that print, so the frame stays until the limit.
      timer = setTimeout(() => (isFinished ? stop() : end({ type: "timeout" })), RUN_LIMIT);
    }
    // Code with an error is over too. The limit then only cleans up.
    if (message.type === "finished" || message.type === "error") isFinished = true;
    onEvent(message);
  }

  endCurrentRun = () => (isFinished ? stop() : end({ type: "stopped" }));
  window.addEventListener("message", receive);
  document.body.append(frame);

  // Loaded on the first run, so pages stay small for people who only read.
  Promise.all([import("@codesandbox/sandpack-client"), import("@/lib/guard-loops")])
    .then(([{ loadSandpackClient }, { guardLoops }]) => {
      if (isStopped) return undefined;
      const script = createBootScript({ ...input, code: guardLoops(input.code) });
      return loadSandpackClient(
        frame,
        {
          template: "parcel",
          entry: "/index.js",
          files: {
            "/package.json": { code: '{ "main": "/index.js" }' },
            // As a string, so the old Babel of Sandpack does not try to read it.
            "/index.js": { code: `(0, eval)(${JSON.stringify(script)});` },
          },
        },
        { showErrorScreen: false, showLoadingScreen: false, showOpenInCodeSandbox: false },
      );
    })
    .then((client) => {
      if (!client) return;
      destroyClient = () => client.destroy();
      if (isStopped) client.destroy();
    })
    .catch(() => {
      if (!isStopped) end({ type: "failed" });
    });

  return stop;
}

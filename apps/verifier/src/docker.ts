import { spawn } from "node:child_process";

export interface CommandResult {
  /** Null when the command was stopped or did not start. */
  exitCode: number | null;
  stdout: string;
  stderr: string;
  /** True when there was more output than we keep. */
  wasCut: boolean;
  timedOut: boolean;
}

interface CommandOptions {
  timeout: number;
  /** Bytes to keep of stdout and of stderr. */
  maxOutput?: number;
  /** Runs when the time is over, before the command itself is stopped. */
  onTimeout?: () => Promise<unknown>;
}

/** Collects the first bytes of a stream and drops the rest, so endless output cannot fill memory. */
function collect(stream: NodeJS.ReadableStream, max: number) {
  const chunks: Buffer[] = [];
  let size = 0;
  let wasCut = false;
  stream.on("data", (chunk: Buffer) => {
    const part = chunk.subarray(0, max - size);
    if (part.length < chunk.length) wasCut = true;
    if (part.length > 0) chunks.push(part);
    size += part.length;
  });
  return {
    // A cut in the middle of a character leaves a replacement sign. It is not part of the output.
    text: () =>
      Buffer.concat(chunks)
        .toString("utf8")
        .replace(wasCut ? /\ufffd$/ : /(?!)/, ""),
    wasCut: () => wasCut,
  };
}

/**
 * Runs docker with a list of arguments. There is no shell, so no text from an author can ever
 * become a command.
 */
export function docker(
  args: string[],
  { timeout, maxOutput = 1024 * 1024, onTimeout }: CommandOptions,
): Promise<CommandResult> {
  return new Promise((resolve) => {
    const child = spawn("docker", args, { stdio: ["ignore", "pipe", "pipe"] });
    const stdout = collect(child.stdout, maxOutput);
    const stderr = collect(child.stderr, maxOutput);
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      void Promise.resolve(onTimeout?.()).finally(() => child.kill("SIGKILL"));
    }, timeout);

    const finish = (exitCode: number | null) => {
      clearTimeout(timer);
      resolve({
        exitCode,
        stdout: stdout.text(),
        stderr: stderr.text(),
        wasCut: stdout.wasCut(),
        timedOut,
      });
    };
    child.on("error", () => finish(null));
    child.on("close", finish);
  });
}

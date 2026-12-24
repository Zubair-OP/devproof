import { randomUUID } from "node:crypto";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CheckReport, QueuedSnippet } from "@devproof/shared";
import { docker } from "./docker.ts";
import {
  judge,
  judgeInstall,
  MEMORY_LIMIT,
  OUTPUT_MAX,
  readVersions,
  systemError,
  TIME_LIMIT,
  type Outcome,
} from "./judge.ts";

const IMAGE = "devproof-sandbox";
const INSTALL_TIMEOUT = 90_000;
/** For docker commands that do not run any code of an author. */
const DOCKER_TIMEOUT = 60_000;

/** The rules for every container, also for the one that installs packages. */
const LOCKED = [
  "--user=node",
  "--read-only",
  "--cap-drop=ALL",
  "--security-opt=no-new-privileges",
  "--ulimit=core=0",
  "--cpus=1",
  // Docker does not save the output on the disk of the machine. We read it directly.
  "--log-driver=none",
  "--env=NO_COLOR=1",
  "--env=HOME=/tmp",
];

/** Builds the image and returns its Node.js version, or null when Docker does not work. */
export async function buildImage(folder: string): Promise<string | null> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const build = await docker(["build", "--tag", IMAGE, folder], { timeout: 5 * 60_000 });
    if (build.exitCode !== 0) continue;
    const version = await docker(["run", "--rm", "--network=none", IMAGE, "node", "--version"], {
      timeout: DOCKER_TIMEOUT,
    });
    if (version.exitCode === 0) return version.stdout.trim();
  }
  return null;
}

/** Tests one snippet in new containers and removes everything after it. */
export async function checkSnippet(
  snippet: QueuedSnippet,
  nodeVersion: string,
  registry = "https://registry.npmjs.org/",
): Promise<CheckReport> {
  const id = `devproof-${randomUUID()}`;
  const folder = mkdtempSync(join(tmpdir(), "snippet-"));
  const start = Date.now();
  let resolvedPackages: Record<string, string> = {};

  const finish = (outcome: Outcome): CheckReport => ({
    snippetId: snippet.id,
    ticket: snippet.ticket,
    ...outcome,
    nodeVersion,
    resolvedPackages,
    durationMs: Date.now() - start,
  });

  try {
    // The code goes in as a file. It is never a part of a command.
    writeFileSync(join(folder, "snippet.mjs"), snippet.code);
    chmodSync(folder, 0o755);

    const volume = await docker(["volume", "create", id], { timeout: DOCKER_TIMEOUT });
    if (volume.exitCode !== 0) return finish(systemError("Docker did not work."));

    if (snippet.packages.length > 0) {
      const installed = await twice(async () => {
        const { versions, outcome } = await install(id, snippet.packages, registry);
        if (versions) resolvedPackages = versions;
        return outcome;
      });
      if (installed.result !== "PASSED") return finish(installed);
    }
    return finish(await twice(() => run(id, folder, snippet.expectedOutput)));
  } finally {
    // --force also removes a container that is still running.
    await docker(["volume", "rm", "--force", id], { timeout: DOCKER_TIMEOUT });
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Code counts as broken only when it fails two times in a row. */
async function twice(attempt: () => Promise<Outcome>): Promise<Outcome> {
  const first = await attempt();
  return first.result === "FAILED" ? attempt() : first;
}

/** Network on, but no code of the author runs: npm does not start any install scripts. */
async function install(volume: string, packages: string[], registry: string) {
  const name = `${volume}-install-${randomUUID()}`;
  const { exitCode, stdout } = await docker(
    [
      "run",
      "--rm",
      `--name=${name}`,
      ...LOCKED,
      "--memory=1g",
      "--memory-swap=1g",
      "--pids-limit=256",
      "--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=64m",
      `--mount=type=volume,source=${volume},target=/work`,
      IMAGE,
      "npm",
      "install",
      "--json",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--no-update-notifier",
      // Packages may only come from the registry, also the packages of packages.
      "--allow-git=none",
      "--allow-remote=none",
      "--allow-file=none",
      "--allow-directory=none",
      `--registry=${registry}`,
      "--cache=/work/.npm",
      "--fetch-retries=2",
      "--fetch-retry-mintimeout=2000",
      "--fetch-timeout=30000",
      // Nothing after this can be read as an option.
      "--",
      ...packages.map((item) => `${item}@latest`),
    ],
    { timeout: INSTALL_TIMEOUT, onTimeout: () => remove(name) },
  );
  if (exitCode !== 0) return { outcome: judgeInstall(stdout) };
  const outcome: Outcome = { result: "PASSED", output: null, errorMessage: null };
  return { outcome, versions: readVersions(stdout, packages) };
}

/** Network off. The code can only read its own file and its packages. */
async function run(
  volume: string,
  folder: string,
  expectedOutput: string | null,
): Promise<Outcome> {
  const name = `${volume}-run-${randomUUID()}`;
  try {
    const created = await docker(
      [
        "create",
        `--name=${name}`,
        ...LOCKED,
        "--network=none",
        "--ipc=none",
        `--memory=${MEMORY_LIMIT}`,
        `--memory-swap=${MEMORY_LIMIT}`,
        "--pids-limit=64",
        "--tmpfs=/tmp:rw,noexec,nosuid,nodev,size=16m",
        `--mount=type=volume,source=${volume},target=/work,readonly`,
        `--mount=type=bind,source=${folder},target=/app/code,readonly`,
        "--workdir=/tmp",
        IMAGE,
        "node",
        "/app/code/snippet.mjs",
      ],
      { timeout: DOCKER_TIMEOUT },
    );
    if (created.exitCode !== 0) return systemError("Docker did not work.");

    const { stdout, stderr, wasCut, timedOut } = await docker(["start", "--attach", name], {
      timeout: TIME_LIMIT,
      maxOutput: OUTPUT_MAX,
      onTimeout: () => docker(["kill", name], { timeout: DOCKER_TIMEOUT }),
    });

    // The exit code of "docker start" can also be an error of Docker itself, so ask Docker.
    const inspected = await docker(["inspect", "--format={{json .State}}", name], {
      timeout: DOCKER_TIMEOUT,
    });
    if (inspected.exitCode !== 0) return systemError("Docker did not work.");
    const state = JSON.parse(inspected.stdout) as {
      Status: string;
      ExitCode: number;
      OOMKilled: boolean;
      Error: string;
    };
    // "exited" is the only state of a container that really ran to an end.
    if (state.Error || (state.Status !== "exited" && !timedOut)) {
      return systemError("Docker could not start the code.");
    }
    return judge(
      { exitCode: state.ExitCode, outOfMemory: state.OOMKilled, stdout, stderr, wasCut, timedOut },
      expectedOutput,
    );
  } finally {
    await remove(name);
  }
}

const remove = (name: string) => docker(["rm", "--force", name], { timeout: DOCKER_TIMEOUT });

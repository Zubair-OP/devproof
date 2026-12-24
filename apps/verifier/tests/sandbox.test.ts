import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { docker } from "../src/docker.ts";
import { buildImage, checkSnippet } from "../src/sandbox.ts";

// These tests start real containers, so they only run where Docker is, on GitHub Actions.
// See .github/workflows/verifier-tests.yml

let nodeVersion = "";
const check = (
  code: string,
  { packages = [] as string[], expectedOutput = null as string | null, registry = "" } = {},
) =>
  checkSnippet(
    { id: randomUUID(), ticket: "t", code, packages, expectedOutput },
    nodeVersion,
    registry || undefined,
  );

describe.skipIf(!process.env.DOCKER_TESTS)("the sandbox", { timeout: 200_000 }, () => {
  beforeAll(async () => {
    nodeVersion = (await buildImage(`${import.meta.dirname}/..`)) ?? "";
    expect(nodeVersion).toMatch(/^v26\./);
  }, 300_000);

  it("runs code with the newest packages", async () => {
    const report = await check('import _ from "lodash";\nconsole.log(_.sum([1, 2, 3]));', {
      packages: ["lodash", "@sindresorhus/is"],
      expectedOutput: "6",
    });
    expect(report).toMatchObject({ result: "PASSED", output: "6\n", errorMessage: null });
    expect(Object.keys(report.resolvedPackages ?? {})).toEqual(["lodash", "@sindresorhus/is"]);
  });

  it("reports code that throws, with its place", async () => {
    const report = await check('console.log("before");\nthrow new Error("boom");');
    expect(report).toMatchObject({ result: "FAILED", output: "before\n" });
    expect(report.errorMessage).toContain("Error: boom");
    expect(report.errorMessage).toContain("snippet.mjs:2");
  });

  it.each([
    ["an endless loop", "for (;;) {}"],
    ["a timer that never ends", "setInterval(() => {}, 1000);"],
  ])("stops %s", async (_name, code) => {
    const report = await check(code);
    expect(report).toMatchObject({ result: "FAILED", errorMessage: "Stopped after 10 seconds." });
  });

  it("stops endless output and keeps the first 10 KB", async () => {
    // The unread text fills the memory of the container, so it can end before the 10 seconds.
    const report = await check('for (;;) console.log("x".repeat(1000));');
    expect(report.result).toBe("FAILED");
    expect(report.output).toHaveLength(10 * 1024);
  });

  it("stops code that takes too much memory", async () => {
    const report = await check(
      "const all = []; for (;;) all.push(Buffer.alloc(8 * 1024 * 1024, 1));",
    );
    expect(report).toMatchObject({ result: "FAILED" });
    expect(report.errorMessage).toContain("256 MB");
  });

  it("does not let process.exit look like a problem of Docker", async () => {
    expect((await check("process.exit(125);")).result).toBe("FAILED");
  });

  it("has no network", async () => {
    const report = await check(`
      import { networkInterfaces } from "node:os";
      import { connect } from "node:net";
      for (const url of ["https://registry.npmjs.org", "http://1.1.1.1", "http://169.254.169.254"]) {
        console.log(await fetch(url).then(() => "OPEN", () => "closed"));
      }
      const socket = connect(53, "8.8.8.8");
      console.log(await new Promise((resolve) => {
        socket.on("connect", () => resolve("OPEN")).on("error", () => resolve("closed"));
      }));
      console.log(Object.keys(networkInterfaces()).join());
    `);
    expect(report.output).toBe("closed\nclosed\nclosed\nclosed\nlo\n");
  });

  it("cannot read a secret or change anything outside /tmp", async () => {
    process.env.HOST_SECRET = "host-secret-value";
    const report = await check(
      `
      import { execFileSync } from "node:child_process";
      import { existsSync, readFileSync, writeFileSync } from "node:fs";
      import { getuid } from "node:process";
      const tryWrite = (path) => {
        try { writeFileSync(path, "x"); return "WRITTEN"; } catch (error) { return error.code; }
      };
      console.log(Object.keys(process.env).sort().join());
      console.log("root:", getuid() === 0);
      const status = readFileSync("/proc/self/status", "utf8");
      console.log(/CapEff:\\s*(\\w+)/.exec(status)[1], /NoNewPrivs:\\s*(\\d)/.exec(status)[1]);
      console.log(existsSync("/var/run/docker.sock"), existsSync("/home/runner"));
      for (const path of ["/app/code/snippet.mjs", "/work/x", "/work/node_modules/lodash/x", "/etc/x", "/home/node/x"]) {
        console.log(tryWrite(path));
      }
      console.log(tryWrite("/tmp/x"));
      writeFileSync("/tmp/run.sh", "#!/bin/sh\\necho RAN", { mode: 0o755 });
      try { console.log(execFileSync("/tmp/run.sh").toString()); } catch (error) { console.log(error.code); }
      try { writeFileSync("/tmp/big", Buffer.alloc(20 * 1024 * 1024)); console.log("WRITTEN"); }
      catch (error) { console.log(error.code); }
    `,
      { packages: ["lodash"] },
    );
    const lines = report.output!.trim().split("\n");
    expect(report.errorMessage).toBeNull();
    expect(lines).toEqual([
      "HOME,HOSTNAME,NODE_VERSION,NO_COLOR,PATH,YARN_VERSION",
      "root: false",
      "0000000000000000 1",
      "false false",
      ...Array.from({ length: 5 }, () => "EROFS"),
      "WRITTEN",
      "EACCES",
      "ENOSPC",
    ]);
  });

  it("limits the number of processes", async () => {
    const report = await check(`
      import { spawn } from "node:child_process";
      let failed = 0;
      const children = Array.from({ length: 100 }, () => spawn("sleep", ["5"]).on("error", () => failed++));
      await new Promise((resolve) => setTimeout(resolve, 1000));
      console.log(failed > 0);
      children.forEach((child) => child.kill("SIGKILL"));
      process.exit(0);
    `);
    expect(report.output).toBe("true\n");
  });

  it("starts the second try from zero", async () => {
    const report = await check(`
      import { existsSync, writeFileSync } from "node:fs";
      const isSecond = existsSync("/tmp/seen");
      writeFileSync("/tmp/seen", "");
      if (!isSecond) throw new Error("first");
    `);
    expect(report.result).toBe("FAILED");
  });

  it("does not run install scripts", async () => {
    // core-js prints an advert in its postinstall script. esbuild replaces its own file.
    const report = await check(
      `
      import { readFileSync } from "node:fs";
      const file = readFileSync("/work/node_modules/esbuild/bin/esbuild");
      console.log(file.subarray(0, 2).toString());
    `,
      { packages: ["esbuild"] },
    );
    expect(report.output).toBe("#!\n");
  });

  it("calls a missing package broken, and a registry that is down not", async () => {
    const missing = await check("1;", { packages: ["devproof-this-package-does-not-exist"] });
    expect(missing).toMatchObject({ result: "FAILED" });
    expect(missing.errorMessage).toContain("could not install");

    const down = await check("1;", { packages: ["lodash"], registry: "http://127.0.0.1:1/" });
    expect(down).toMatchObject({ result: "SYSTEM_ERROR", output: null });
  });

  it("leaves nothing behind", async () => {
    const list = async (...args: string[]) =>
      (await docker([...args, "--filter=name=devproof-", "--quiet"], { timeout: 10_000 })).stdout;
    expect(await list("ps", "--all")).toBe("");
    expect(await list("volume", "ls")).toBe("");
  });
});

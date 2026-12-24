import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PublicPost } from "@devproof/shared";
import request from "supertest";
import { describe, expect, it, onTestFinished } from "vitest";
import { startTestApp, VERIFIER_SECRET } from "./helpers/test-app.js";

// The whole nightly run: the three real scripts, real Docker, and this API with a test database.
// It only runs where Docker is. See .github/workflows/verifier-tests.yml

const VERIFIER = join(import.meta.dirname, "../../verifier/src");

describe.skipIf(!process.env.DOCKER_TESTS)("the nightly run", { timeout: 300_000 }, () => {
  it("checks code from the queue to the badge", async () => {
    const test = await startTestApp();
    const server = test.app.listen(0, "127.0.0.1");
    onTestFinished(async () => {
      server.close();
      await test.stop();
    });
    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address() as AddressInfo;
    const author = await test.login("AUTHOR");
    let runs = 0;

    /** Runs one script like its job on GitHub. Only fetch and report get the secret. */
    function script(name: string, cwd: string, extra: Record<string, string>): Promise<string> {
      return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [join(VERIFIER, `${name}.ts`)], {
          cwd,
          env: { PATH: process.env.PATH, HOME: process.env.HOME, ...extra },
        });
        let log = "";
        child.stdout.on("data", (chunk) => (log += chunk));
        child.stderr.on("data", (chunk) => (log += chunk));
        child.on("close", (code) =>
          code === 0 ? resolve(log) : reject(new Error(`${name} ended with ${code}: ${log}`)),
        );
      });
    }

    async function nightlyRun(npmRegistry?: string): Promise<string> {
      const cwd = mkdtempSync(join(tmpdir(), "nightly-"));
      const api = {
        API_URL: `http://127.0.0.1:${port}`,
        VERIFIER_SECRET,
        RUN_ID: `${++runs}-1`,
      };
      return (
        (await script("fetch", cwd, api)) +
        (await script("run", cwd, npmRegistry ? { NPM_REGISTRY: npmRegistry } : {})) +
        (await script("report", cwd, api))
      );
    }

    async function publish(draftContent: string, id?: string): Promise<PublicPost> {
      const post = (method: "post" | "patch", path: string, body?: object) =>
        request(test.app)[method](`/api/v1/posts${path}`).set(author.headers).send(body);
      const postId = id ?? (await post("post", "")).body.post.id;
      await post("patch", `/${postId}`, { title: "Nightly", draftContent });
      return (await post("post", `/${postId}/publish`, {})).body.post;
    }
    const badges = async (slug: string) => {
      const { body } = await request(test.app).get(`/api/v1/posts/${slug}`);
      return Object.fromEntries(
        (body.post as PublicPost).snippets.map(({ name, status }) => [name, status]),
      );
    };
    const block = (name: string, code: string, options = "") =>
      `\`\`\`js run name=${name}${options}\n${code}\n\`\`\`\n\n`;

    const loop = block("loop", "while (true) {}");
    const lodash = block(
      "lodash",
      'import _ from "lodash";\nconsole.log(_.sum([1, 2, 3]));',
      " packages=lodash",
    );
    const output = "```output for=lodash\n6\n```\n\n";
    const works = block("changes", 'console.log("::error::hello from the code");');
    const throws = block("throws", 'throw new Error("secret-looking text");');

    const post = await publish(loop + throws + lodash + output + works);
    const log = await nightlyRun();
    expect(await badges(post.slug)).toEqual({
      loop: "BROKEN",
      throws: "BROKEN",
      lodash: "WORKING",
      changes: "WORKING",
    });
    // Nothing from the code is in the public logs.
    expect(log).not.toMatch(/::error::|hello|secret-looking/);
    expect(test.emails).toHaveLength(0);

    // npm is down: the badge of the package block stays, and it is written down as our problem.
    await nightlyRun("http://127.0.0.1:1/");
    expect(await badges(post.slug)).toMatchObject({ lodash: "WORKING", changes: "WORKING" });
    expect(await test.prisma.checkRun.count({ where: { result: "SYSTEM_ERROR" } })).toBe(1);

    // The world changes and the code breaks. Here we change the stored code instead of a package.
    await test.prisma.snippet.updateMany({
      where: { key: "changes" },
      data: { code: "null.x;" },
    });
    await nightlyRun();
    expect(await badges(post.slug)).toMatchObject({ changes: "BROKEN" });
    await nightlyRun();
    expect(test.emails).toHaveLength(1);
    expect(test.emails[0]!.text).toContain("TypeError");

    // The author fixes it.
    await publish(lodash + output + block("changes", "console.log(1);"), post.id);
    expect(await badges(post.slug)).toEqual({ lodash: "WORKING", changes: "NOT_CHECKED" });
    await nightlyRun();
    expect(await badges(post.slug)).toEqual({ lodash: "WORKING", changes: "WORKING" });
  });
});

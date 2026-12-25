import { describe, expect, it } from "vitest";
import { parseSnippets } from "../src/snippets/parse-snippets.js";

const block = (info: string, code = "console.log(1);") => `\`\`\`${info}\n${code}\n\`\`\``;
const messages = (markdown: string) => parseSnippets(markdown).errors.map((e) => e.message);

describe("valid blocks", () => {
  it("reads the example from the build plan", () => {
    const code = 'import _ from "lodash";\nconsole.log(_.sum([1, 2, 3]));';
    const markdown = `Text\n\n${block("js run name=sum-numbers packages=lodash", code)}\n\n${block("output for=sum-numbers", "6")}`;
    expect(parseSnippets(markdown)).toEqual({
      errors: [],
      snippets: [
        {
          line: 3,
          name: "sum-numbers",
          code,
          packages: ["lodash"],
          expectedOutput: "6",
          checkEnabled: true,
        },
      ],
    });
  });

  it("ignores code that is not runnable", () => {
    const markdown = [block("js"), block("bash"), block(""), "    indented run name=x"].join(
      "\n\n",
    );
    expect(parseSnippets(markdown)).toEqual({ snippets: [], errors: [] });
  });

  it("ignores a runnable block that is only shown inside a longer fence", () => {
    const markdown = `\`\`\`\`markdown\n${block("js run name=a")}\n\`\`\`\``;
    expect(parseSnippets(markdown)).toEqual({ snippets: [], errors: [] });
  });

  it("reads check=off, scoped packages and an output above the code", () => {
    const markdown = [
      block("output for=a", "1"),
      block("js run name=a check=off packages=@scope/pkg,zod"),
    ].join("\n\n");
    expect(parseSnippets(markdown).snippets[0]).toMatchObject({
      checkEnabled: false,
      packages: ["@scope/pkg", "zod"],
      expectedOutput: "1",
    });
  });

  it("finds blocks inside lists and quotes, in reading order", () => {
    const markdown = `- item\n\n  \`\`\`js run name=first\n  1\n  \`\`\`\n\n> \`\`\`js run name=second\n> 2\n> \`\`\``;
    expect(parseSnippets(markdown).snippets.map((s) => s.name)).toEqual(["first", "second"]);
  });
});

describe("invalid blocks", () => {
  it.each([
    ["no name", "js run", "Add name="],
    ["an empty name", "js run name=", "Add name="],
    ["a bad name", "js run name=Sum_Numbers", "small letters"],
    ["another language", "python run name=a", "Only js"],
    ["an unknown option", "js run name=a color=red", "not a known option"],
    ["a space between packages", "js run name=a packages=zod, lodash", "not a known option"],
    ["the same option twice", "js run name=a name=b", "used twice"],
    ["a wrong check value", "js run name=a check=on", "check=off"],
    ["six packages", "js run name=a packages=a,b,c,d,e,f", "5 packages"],
  ])("rejects %s", (_name, info, expected) => {
    expect(messages(block(info))).toEqual([expect.stringContaining(expected)]);
    expect(parseSnippets(block(info)).snippets).toEqual([]);
  });

  it.each([
    "https://example.com/x.tgz",
    "git+ssh://git@github.com/a/b.git",
    "github:user/repo",
    "user/repo",
    "./local",
    "../up",
    "/etc/passwd",
    "file:x",
    "-g",
    "--registry=http://evil.test",
    "lodash@4",
    "lodash;ls",
    "$(ls)",
    "Lodash",
    "",
  ])("rejects the package %j", (name) => {
    expect(messages(block(`js run name=a packages=${name}`))).toEqual([
      expect.stringContaining("not a valid npm package name"),
    ]);
  });

  it("rejects an empty block", () => {
    expect(messages(block("js run name=a", " "))).toEqual(['The block "a" is empty.']);
  });

  it("rejects a name that is used twice and gives the line of the second block", () => {
    const { errors } = parseSnippets(`${block("js run name=a")}\n\n${block("js run name=a")}`);
    expect(errors).toEqual([{ line: 5, message: expect.stringContaining("used twice") }]);
  });

  it("rejects outputs that belong to no block, or to a block that has one", () => {
    expect(messages(block("output", "1"))).toEqual(["Add for=name to the output block."]);
    expect(messages(block("output for=b", "1"))).toEqual([expect.stringContaining('"b"')]);
    const twice = [block("js run name=a"), block("output for=a"), block("output for=a")];
    expect(messages(twice.join("\n\n"))).toEqual([expect.stringContaining("already has")]);
  });
});

// Each of these once took between 15 seconds and several minutes.
it.each([
  ["quotes", ">"],
  ["lists inside each other", `${"- ".repeat(10)}a\n`],
  ["links", "[a]("],
  ["closed brackets", "[a]"],
  ["bold text", "a**b_"],
])("reads the longest allowed post made only of %s in time", (_name, part) => {
  const start = performance.now();
  parseSnippets(part.repeat(100_000 / part.length));
  expect(performance.now() - start).toBeLessThan(3000);
});

it("still finds the blocks of a post with a long list", () => {
  const list = "- item\n".repeat(1500);
  expect(parseSnippets(`${list}\n${block("js run name=a")}`).snippets).toHaveLength(1);
});

describe("text that is slow to render", () => {
  it.each([
    ["one long block", "[a]".repeat(1001)],
    ["many blocks", "**a** `b`\n\n".repeat(900)],
    ["a list", "- **a** `b`\n".repeat(900)],
    ["a footnote", `[^a]: x\n\n    ${"[a]".repeat(1001)}`],
  ])("rejects %s", (_name, markdown) => {
    expect(messages(markdown)[0]).toContain("too many links");
  });

  it("allows a long normal post and does not count fenced code", () => {
    const text = "Use `a` with **b**, see [the docs](https://a.test).\n\n".repeat(400);
    expect(messages(text + block("js", "a[b][c];".repeat(5000)))).toEqual([]);
  });
});

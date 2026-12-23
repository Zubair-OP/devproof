import { expect, it } from "vitest";
import { guardLoops } from "@/lib/guard-loops";

/** Runs the changed code. The guard throws after 1000 calls, so an endless loop ends the test. */
function run(code: string) {
  const output: unknown[] = [];
  let calls = 0;
  const guard = () => {
    if (++calls > 1000) throw new Error("endless");
  };
  new Function("log", "__devproof", guardLoops(code))((value: unknown) => output.push(value), {
    guard,
  });
  return { output, calls };
}

it.each([
  ["while", "while (true) {}"],
  ["while without a block", "while (true) ;"],
  ["for", "for (;;) {}"],
  ["for without a block", "let i = 0; for (;;) i++;"],
  ["do", "do {} while (true);"],
  ["do without a block", "let i = 0; do i++; while (true);"],
  ["a loop that catches errors", "while (true) { try { throw 1; } catch {} }"],
  ["a loop inside a function", "const f = () => { for (;;) {} }; f();"],
  ["loops inside each other", "for (;;) for (;;) while (true) ;"],
])("stops an endless loop: %s", (_name, code) => {
  expect(() => run(code)).toThrow("endless");
});

it.each([
  ["for of", "for (const x of [1, 2]) log(x);", [1, 2]],
  ["for in", "for (const x in { a: 1, b: 2 }) { log(x); }", ["a", "b"]],
  [
    "nested",
    "for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (i !== j) log(i); else log('=');",
    ["=", 0, 1, "="],
  ],
  ["do", "let i = 0; do log(i++); while (i < 2)", [0, 1]],
  [
    "a label",
    "a: for (const x of [1, 2, 3]) { for (;;) { if (x === 2) break a; continue a; } }  log('end');",
    ["end"],
  ],
])("does not change what a normal loop does: %s", (_name, code, expected) => {
  const { output, calls } = run(code);
  expect(output).toEqual(expected);
  expect(calls).toBeGreaterThan(0);
});

it("leaves text, code without loops and code with a syntax error alone", () => {
  for (const code of ['log("while (true) {}"); // for (;;) {}', "while (true) { const a = ; }"]) {
    expect(guardLoops(code)).toBe(code);
  }
});

it("keeps the number of lines", () => {
  const code = "for (;;)\n  a();\nwhile (b)\n{\n}\n";
  expect(guardLoops(code).split("\n")).toHaveLength(code.split("\n").length);
});

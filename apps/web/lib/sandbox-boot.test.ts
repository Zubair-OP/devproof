import { expect, it } from "vitest";
import { createBootScript } from "@/lib/sandbox-boot";

const boot = (code: string, packages: string[] = []) =>
  createBootScript({ name: "test", code, packages });

it.each([
  ["quotes and line breaks", "console.log(\"a\", 'b');\nconsole.log(`c ${1}`);"],
  ["a closing script tag", 'console.log("</script>");'],
  ["backslashes and special line ends", 'console.log("\\n\u2028\u2029");'],
])("stays valid JavaScript with %s in the code", (_name, code) => {
  // It only parses the script. Nothing runs here.
  expect(() => new Function(boot(code))).not.toThrow();
});

it("keeps the code on its own lines, so errors show the right line", () => {
  const source = /new Blob\(\[(".*?[^\\]")\], \{ type/.exec(boot("one();\ntwo();"))?.[1];
  const lines = (JSON.parse(source ?? "") as string).split("\n");
  expect(lines[0]).toContain("one();");
  expect(lines[1]).toBe("two();");
});

it("gets packages and their files from the CDN", () => {
  const map = /map\.textContent = (".*");/.exec(boot("", ["@scope/pkg"]))?.[1];
  expect(JSON.parse(JSON.parse(map ?? "") as string)).toEqual({
    imports: {
      "@scope/pkg": "https://esm.sh/@scope/pkg",
      "@scope/pkg/": "https://esm.sh/@scope/pkg/",
    },
  });
});

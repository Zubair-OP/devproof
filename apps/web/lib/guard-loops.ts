import { javascriptLanguage } from "@codemirror/lang-javascript";

const LOOPS = new Set(["WhileStatement", "DoStatement", "ForStatement"]);
const GUARD = "__devproof.guard();";

/**
 * Puts a call at the start of every loop, which stops a loop that never ends. Without it the browser
 * could not run the next block, and in some browsers the whole page would freeze.
 * It adds no lines, so the line numbers in errors stay right.
 */
export function guardLoops(code: string): string {
  const inserts: { at: number; text: string }[] = [];
  let isValid = true;

  javascriptLanguage.parser.parse(code).iterate({
    enter(node) {
      if (node.type.isError) isValid = false;
      if (!LOOPS.has(node.name)) return;
      // The body is the last part, but "do" has its condition after the body.
      const body =
        node.name === "DoStatement" ? node.node.firstChild?.nextSibling : node.node.lastChild;
      if (!body) return;
      if (body.name === "Block") {
        inserts.push({ at: body.from + 1, text: GUARD });
      } else {
        inserts.push({ at: body.from, text: `{${GUARD}` }, { at: body.to, text: "}" });
      }
    },
  });
  // The browser explains a syntax error better when the code is unchanged.
  if (!isValid) return code;

  let result = "";
  let done = 0;
  for (const { at, text } of inserts.toSorted((a, b) => a.at - b.at)) {
    result += code.slice(done, at) + text;
    done = at;
  }
  return result + code.slice(done);
}

import type { Element, ElementContent, Root } from "hast";

export interface Heading {
  id: string;
  text: string;
  /** 2 for h2, 3 for h3 and so on. */
  level: number;
}

/**
 * A rehype plugin that gives each heading an ID and a level without gaps, because the post title
 * is the h1 and authors start with # or ###. It also adds the headings to the list it gets.
 */
export function rehypeHeadings(headings: Heading[]) {
  const usedIds = new Set<string>();
  // The levels, as the author wrote them, of the headings around the current one.
  const parents: number[] = [];

  function visit(node: Root | Element) {
    for (const child of node.children) {
      if (child.type !== "element") continue;
      const written = Number(/^h([1-6])$/.exec(child.tagName)?.[1]);
      // The title above the footnotes already has an ID that the footnotes use.
      if (!written || child.properties.id) {
        visit(child);
        continue;
      }
      while ((parents.at(-1) ?? 0) >= written) parents.pop();
      parents.push(written);

      const text = textOf(child).trim();
      const level = Math.min(parents.length + 1, 6);
      child.tagName = `h${level}`;
      child.properties.id = freeId(text, usedIds);
      if (text) headings.push({ id: child.properties.id, text, level });
    }
  }
  return (tree: Root) => visit(tree);
}

/**
 * The prefix matters. An element with id="process" becomes window.process, which breaks scripts.
 */
function freeId(text: string, usedIds: Set<string>): string {
  const words = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const base = ["section", ...words].join("-");
  let id = base;
  for (let number = 2; usedIds.has(id); number++) id = `${base}-${number}`;
  usedIds.add(id);
  return id;
}

function textOf(node: ElementContent): string {
  if (node.type === "text") return node.value;
  return node.type === "element" ? node.children.map(textOf).join("") : "";
}

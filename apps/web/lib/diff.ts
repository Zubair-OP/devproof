import { diffLines } from "diff";

export type DiffRow =
  { type: "added" | "removed" | "same"; text: string } | { type: "skipped"; count: number };

/** Unchanged lines shown around each change. */
const CONTEXT = 3;

const toLines = (text: string) => text.replace(/\n$/, "").split("\n");

/** Compares two texts line by line. Long unchanged parts become one "skipped" row. */
export function diffRows(before: string, after: string): DiffRow[] {
  // The final line break makes the last line equal to the same line in the middle of a text.
  const [old, current] = [`${before}\n`, `${after}\n`];
  // Two very different long texts can take too long. Then show one removed and one added part.
  const parts = diffLines(old, current, { timeout: 2000 }) ?? [
    { value: old, removed: true, added: false },
    { value: current, removed: false, added: true },
  ];

  return parts.flatMap((part, index): DiffRow[] => {
    const lines = toLines(part.value);
    if (part.added || part.removed) {
      return lines.map((text) => ({ type: part.added ? "added" : "removed", text }));
    }

    const same = (some: string[]): DiffRow[] => some.map((text) => ({ type: "same", text }));
    const top = index === 0 ? 0 : CONTEXT;
    const bottom = index === parts.length - 1 ? 0 : CONTEXT;
    const count = lines.length - top - bottom;
    if (count < 2) return same(lines);
    return [
      ...same(lines.slice(0, top)),
      { type: "skipped", count },
      ...same(lines.slice(lines.length - bottom)),
    ];
  });
}

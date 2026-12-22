import { randomBytes } from "node:crypto";

/** Example: "Zod: the José guide" becomes "zod-the-jose-guide". Can be empty for other scripts. */
export function slugify(text: string, maxLength: number): string {
  return text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, maxLength)
    .replace(/^-+|-+$/g, "");
}

/** Makes a slug unique, for example "my-post-4f9c1a". */
export const withRandomEnd = (slug: string) => `${slug}-${randomBytes(3).toString("hex")}`;

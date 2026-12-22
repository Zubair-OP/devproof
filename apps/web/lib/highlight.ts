import { bundledLanguages, codeToTokens, createCssVariablesTheme } from "shiki";

// Token colors are CSS variables in globals.css, so one result fits light and dark mode.
const theme = createCssVariablesTheme({ name: "devproof", variablePrefix: "--code-" });

/** Splits code into colored tokens, one array per line. An unknown language stays plain. */
export async function highlight(code: string, language = "js") {
  const lang = language in bundledLanguages ? (language as keyof typeof bundledLanguages) : "text";
  const { tokens } = await codeToTokens(code, { lang, theme });
  return tokens;
}

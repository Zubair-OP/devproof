import { codeToTokens, createCssVariablesTheme } from "shiki";

// Token colors are CSS variables in globals.css, so one result fits light and dark mode.
const theme = createCssVariablesTheme({ name: "devproof", variablePrefix: "--code-" });

/** Splits JavaScript into colored tokens, one array per line. */
export async function highlight(code: string) {
  const { tokens } = await codeToTokens(code, { lang: "js", theme });
  return tokens;
}

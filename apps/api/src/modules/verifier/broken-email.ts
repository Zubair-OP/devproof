interface BrokenEmailInput {
  title: string;
  snippetName: string;
  errorMessage: string | null;
  postUrl: string;
  editorUrl: string;
}

const ERROR_MAX = 600;

/** The email an author gets when a code block stops working. */
export function createBrokenEmail(input: BrokenEmailInput): { subject: string; text: string } {
  const { title, snippetName, errorMessage, postUrl, editorUrl } = input;
  return {
    subject: `A code example stopped working: ${title}`,
    text: `The code example "${snippetName}" in your post "${title}" worked before. It failed twice in the last check with the newest package versions.

What went wrong:
${(errorMessage ?? "No details.").slice(0, ERROR_MAX)}

Readers now see a Broken badge on it: ${postUrl}

Fix the code and publish the post again. The next check then updates the badge:
${editorUrl}

You get this email once. We do not write again while the example stays broken.

DevProof
`,
  };
}

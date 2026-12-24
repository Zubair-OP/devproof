import { createHmac, timingSafeEqual } from "node:crypto";

// The job that runs the code of authors has no secret, but it writes the file with the results. So
// each snippet gets a signed ticket. Without the secret nobody can make one for another snippet.

export const createTicket = (secret: string, runId: string, snippetId: string) =>
  createHmac("sha256", secret).update(`${runId}:${snippetId}`).digest("base64url");

export function isValidTicket(secret: string, runId: string, snippetId: string, ticket: string) {
  const expected = Buffer.from(createTicket(secret, runId, snippetId));
  const sent = Buffer.from(ticket);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

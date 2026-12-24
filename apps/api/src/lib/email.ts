import { setTimeout as wait } from "node:timers/promises";
import { Resend } from "resend";
import type { Env } from "../config/env.js";

const TRIES = 3;

export interface Email {
  to: string;
  subject: string;
  /** Plain text only, so nothing in it can turn into a link with other words or into an image. */
  text: string;
  /** Resend sends one email per key, even when we ask twice because an answer got lost. */
  idempotencyKey: string;
}
export type SendEmail = (email: Email) => Promise<void>;

/** Null until both values are set, so the API also works before Resend is ready. */
export function createEmailSender(
  env: Pick<Env, "RESEND_API_KEY" | "EMAIL_FROM">,
): SendEmail | null {
  const { RESEND_API_KEY, EMAIL_FROM: from } = env;
  if (!RESEND_API_KEY || !from) return null;
  const resend = new Resend(RESEND_API_KEY);

  return async ({ to, subject, text, idempotencyKey }) => {
    for (let attempt = 1; ; attempt++) {
      const { error } = await resend.emails.send({ from, to, subject, text }, { idempotencyKey });
      if (!error) return;
      if (attempt === TRIES) throw new Error(`Resend: ${error.name}: ${error.message}`);
      await wait(attempt * 1000);
    }
  };
}

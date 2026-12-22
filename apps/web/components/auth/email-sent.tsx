import type { ReactNode } from "react";

/** Replaces a form after an email was sent. */
export function EmailSent({ email, children }: { email: string; children: ReactNode }) {
  return (
    <div role="status" className="border-l-3 border-working pl-5">
      <p className="font-heading text-xl font-bold">Check your email</p>
      <p className="mt-1">
        We sent a message to <strong className="wrap-anywhere">{email}</strong>. {children}
      </p>
    </div>
  );
}

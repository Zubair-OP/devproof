const MESSAGES: Record<string, string> = {
  invalid_credentials: "The email or password is wrong.",
  email_not_confirmed: "Confirm your email first. Open the link we sent you.",
  user_already_exists:
    "This email already has an account. Log in instead. If you joined with Google, use Continue with Google.",
  weak_password: "This password is too easy to guess. Use a longer one.",
  same_password: "Use a password that is different from the old one.",
  email_address_invalid: "This email address does not work. Check it and try again.",
  email_address_not_authorized: "We cannot send email to this address yet.",
  over_email_send_rate_limit: "Too many emails were sent. Try again in an hour.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
};

/** Turns a Supabase error into a message for the user. */
export function authMessage(error: { code?: string }): string {
  return MESSAGES[error.code ?? ""] ?? "Something went wrong. Please try again.";
}

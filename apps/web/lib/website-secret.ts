import { createHash, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";

// The API and this website share one secret, to prove to each other who is asking. It has no
// NEXT_PUBLIC_ in its name, so Next.js never puts it in the code for the browser.

const secret = () => process.env.WEB_API_SECRET;
const hash = (value: string) => createHash("sha256").update(value).digest();

/** True when the request comes from our API. Hashes have equal lengths, and the time is constant. */
export function isFromApi(request: Request): boolean {
  const expected = secret();
  const sent = request.headers.get("authorization") ?? "";
  return Boolean(expected) && timingSafeEqual(hash(sent), hash(`Bearer ${expected}`));
}

/**
 * Tells the API who the real visitor is. Without it, all visitors of a page that is rendered here
 * would share one rate limit. Vercel sets x-real-ip itself, so a visitor cannot choose it.
 */
export async function visitorHeaders(): Promise<Record<string, string>> {
  const ip = (await headers()).get("x-real-ip");
  const value = secret();
  return ip && value ? { "X-Visitor-Ip": ip, "X-Website-Secret": value } : {};
}

import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** The page to open after each kind of email link. */
const DESTINATIONS = { email: "/settings?welcome=1", recovery: "/update-password" };

function isLinkType(type: string | null): type is keyof typeof DESTINATIONS {
  return type === "email" || type === "recovery";
}

/** Links in our emails open this route. It swaps the one-time token for a login. */
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");

  if (tokenHash && isLinkType(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) redirect(DESTINATIONS[type]);
  }
  redirect("/login?error=link");
}

import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/** Google sends the user back here. It swaps the one-time code for a login. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

  // There is no code when the user cancels on the Google page.
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) redirect(safeNext(request.nextUrl.searchParams.get("next")));
  }
  redirect("/login?error=google");
}

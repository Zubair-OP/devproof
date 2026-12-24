import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Only pages that need a login. Public pages stay static and fast,
  // and the browser refreshes its own session there.
  matcher: [
    "/settings/:path*",
    "/bookmarks/:path*",
    "/editor/:path*",
    "/dashboard/:path*",
    "/admin/:path*",
    "/update-password",
  ],
};

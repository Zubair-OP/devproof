import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/lib/env";

/** Refreshes the login cookies and sends visitors without a login to the login page. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Always a new client for each request, so two users can never share a session.
  const supabase = createServerClient(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        // These headers stop a shared cache from saving one user's cookies for another.
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // getClaims checks the signature. getSession would trust the cookie, which anyone can forge.
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) return response;

  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname);
  const redirect = NextResponse.redirect(login);
  // Keep cookie changes, for example when Supabase clears a session that ended.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

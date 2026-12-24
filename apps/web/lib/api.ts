import type { ApiErrorBody } from "@devproof/shared";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
}

/** Calls the Express API as the logged in user. Only for the browser. */
export async function api<T>(path: string, { method = "GET", body }: RequestOptions = {}) {
  // getSession is safe here. The browser only sends the token, and Express checks it.
  const { data } = await createClient().auth.getSession();
  const headers = new Headers();
  if (data.session) headers.set("Authorization", `Bearer ${data.session.access_token}`);
  if (body !== undefined) headers.set("Content-Type", "application/json");

  let response: Response;
  try {
    response = await fetch(`${publicEnv.apiUrl}/api/v1${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Could not reach the server. Check your connection.");
  }

  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (json as ApiErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? "UNKNOWN",
      error?.message ?? "Something went wrong. Please try again.",
    );
  }
  return json as T;
}

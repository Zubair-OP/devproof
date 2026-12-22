import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const exchangeCodeForSession = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession } }),
}));
// The real redirect also throws, so nothing after it runs.
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));

const open = (query: string) => GET(new NextRequest(`http://localhost:3000/auth/callback${query}`));

describe("Google callback", () => {
  beforeEach(() => {
    exchangeCodeForSession.mockReset().mockResolvedValue({ error: null });
  });

  it("logs in and opens the page the user wanted", async () => {
    await expect(open("?code=abc&next=/settings")).rejects.toThrow(/^redirect \/settings$/);
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
  });

  it("never opens another site", async () => {
    await expect(open("?code=abc&next=https://evil.test")).rejects.toThrow(/^redirect \/$/);
  });

  it("goes back to login when the code is wrong", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: new Error("bad code") });
    await expect(open("?code=bad")).rejects.toThrow("redirect /login?error=google");
  });

  it("goes back to login when the user cancels", async () => {
    await expect(open("?error=access_denied")).rejects.toThrow("redirect /login?error=google");
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });
});

import { afterEach, expect, it, vi } from "vitest";
import { visitorHeaders } from "./website-secret";

const values = vi.hoisted(() => ({ current: {} as Record<string, string> }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(values.current) }));
afterEach(() => vi.unstubAllEnvs());

it("tells the API the address that Vercel saw, and not the one a visitor wrote", async () => {
  vi.stubEnv("WEB_API_SECRET", "secret");
  values.current = { "x-real-ip": "203.0.113.1", "x-visitor-ip": "198.51.100.1" };
  expect(await visitorHeaders()).toEqual({
    "X-Visitor-Ip": "203.0.113.1",
    "X-Website-Secret": "secret",
  });
});

it("sends nothing without an address or a secret", async () => {
  vi.stubEnv("WEB_API_SECRET", "secret");
  values.current = {};
  expect(await visitorHeaders()).toEqual({});
  vi.stubEnv("WEB_API_SECRET", "");
  values.current = { "x-real-ip": "203.0.113.1" };
  expect(await visitorHeaders()).toEqual({});
});

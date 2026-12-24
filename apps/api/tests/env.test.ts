import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";
import { requiredEnv } from "./helpers/env.js";

const load = (values: NodeJS.ProcessEnv) => loadEnv({ ...requiredEnv, ...values });

describe("loadEnv", () => {
  it("uses safe defaults when values are missing or empty", () => {
    const defaults = {
      ...requiredEnv,
      NODE_ENV: "development",
      PORT: 4000,
      WEB_ORIGIN: "http://localhost:3000",
    };
    expect(load({})).toEqual(defaults);
    expect(load({ NODE_ENV: "", PORT: "", WEB_ORIGIN: "" })).toEqual(defaults);
  });

  it("removes the trailing slash from WEB_ORIGIN", () => {
    expect(load({ WEB_ORIGIN: "https://devproof.test/" }).WEB_ORIGIN).toBe("https://devproof.test");
  });

  it("requires WEB_ORIGIN in production", () => {
    expect(() => load({ NODE_ENV: "production" })).toThrow(/WEB_ORIGIN/);
  });

  it.each([
    ["PORT", "abc"],
    ["PORT", "70000"],
    ["WEB_ORIGIN", "not-a-url"],
    ["WEB_ORIGIN", "ftp://devproof.test"],
    ["NODE_ENV", "staging"],
    ["DATABASE_URL", ""],
    ["DATABASE_URL", "mysql://localhost/db"],
    ["SUPABASE_URL", ""],
    ["SUPABASE_PUBLISHABLE_KEY", ""],
    ["VERIFIER_SECRET", "too-short"],
    ["VISITOR_HASH_SECRET", "too-short"],
  ])("rejects %s=%s", (name, value) => {
    expect(() => load({ [name]: value })).toThrow(name);
  });

  it("does not print the bad value", () => {
    let message = "";
    try {
      load({ WEB_ORIGIN: "my-secret-value" });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain("WEB_ORIGIN");
    expect(message).not.toContain("my-secret-value");
  });
});

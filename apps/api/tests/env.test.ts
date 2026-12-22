import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";

describe("loadEnv", () => {
  it("uses safe defaults when values are missing or empty", () => {
    const defaults = {
      NODE_ENV: "development",
      PORT: 4000,
      WEB_ORIGIN: "http://localhost:3000",
    };
    expect(loadEnv({})).toEqual(defaults);
    expect(loadEnv({ NODE_ENV: "", PORT: "", WEB_ORIGIN: "" })).toEqual(defaults);
  });

  it("removes the trailing slash from WEB_ORIGIN", () => {
    expect(loadEnv({ WEB_ORIGIN: "https://devproof.test/" }).WEB_ORIGIN).toBe(
      "https://devproof.test",
    );
  });

  it("requires WEB_ORIGIN in production", () => {
    expect(() => loadEnv({ NODE_ENV: "production" })).toThrow(/WEB_ORIGIN/);
  });

  it.each([
    ["PORT", "abc"],
    ["PORT", "70000"],
    ["WEB_ORIGIN", "not-a-url"],
    ["WEB_ORIGIN", "ftp://devproof.test"],
    ["NODE_ENV", "staging"],
  ])("rejects %s=%s", (name, value) => {
    expect(() => loadEnv({ [name]: value })).toThrow(name);
  });

  it("does not print the bad value", () => {
    let message = "";
    try {
      loadEnv({ WEB_ORIGIN: "my-secret-value" });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain("WEB_ORIGIN");
    expect(message).not.toContain("my-secret-value");
  });
});

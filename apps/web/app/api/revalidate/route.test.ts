import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const revalidateTag = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidateTag }));

const SECRET = "test-website-secret-with-32-letters";
const call = (authorization?: string) =>
  POST(
    new Request("http://localhost:3000/api/revalidate", {
      method: "POST",
      headers: authorization ? { authorization } : {},
    }),
  );

describe("POST /api/revalidate", () => {
  beforeEach(() => vi.stubEnv("WEB_API_SECRET", SECRET));
  afterEach(() => {
    vi.unstubAllEnvs();
    revalidateTag.mockReset();
  });

  it("clears the public pages for the API", () => {
    expect(call(`Bearer ${SECRET}`).status).toBe(204);
    expect(revalidateTag).toHaveBeenCalledExactlyOnceWith("public", { expire: 0 });
  });

  it.each([undefined, "Bearer wrong", SECRET])("refuses %s", (authorization) => {
    expect(call(authorization).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("stays closed when no secret is set", () => {
    vi.stubEnv("WEB_API_SECRET", "");
    expect(call("Bearer ").status).toBe(401);
    expect(call("Bearer undefined").status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

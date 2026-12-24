import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { callApi } from "../src/api.ts";

const fetchMock = vi.fn<typeof fetch>();
const answer = (status: number, body: object = {}) =>
  new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("API_URL", "https://api.test/");
  vi.stubEnv("VERIFIER_SECRET", "my-secret");
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

it("waits for an API that is asleep", async () => {
  fetchMock
    .mockRejectedValueOnce(new TypeError("fetch failed"))
    .mockResolvedValueOnce(answer(503))
    .mockResolvedValueOnce(answer(200, { ok: true }));
  expect(await callApi("/queue", { delay: 1 })).toEqual({ ok: true });
  expect(fetchMock.mock.lastCall?.[0]).toBe("https://api.test/api/v1/internal/verifier/queue");
});

it("gives up after 6 tries", async () => {
  fetchMock.mockImplementation(async () => answer(502));
  await expect(callApi("/queue", { delay: 1 })).rejects.toThrow("502");
  expect(fetchMock).toHaveBeenCalledTimes(6);
});

it.each([400, 401, 404])("does not repeat a request that got %i", async (status) => {
  fetchMock.mockImplementation(async () => answer(status));
  await expect(callApi("/queue", { delay: 1 })).rejects.toThrow(String(status));
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("never sends the secret without https", async () => {
  vi.stubEnv("API_URL", "http://api.test");
  await expect(callApi("/queue")).rejects.toThrow("https");
  expect(fetchMock).not.toHaveBeenCalled();
});

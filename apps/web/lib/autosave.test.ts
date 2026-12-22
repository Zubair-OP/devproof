import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAutosave, type SaveStatus } from "@/lib/autosave";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

interface Draft {
  title?: string;
  text?: string;
}

/** An autosave whose requests finish only when the test says so. */
function setup() {
  const requests: { changes: Draft; finish: () => void; fail: () => void }[] = [];
  const statuses: SaveStatus[] = [];
  const autosave = createAutosave<Draft>({
    save: (changes) =>
      new Promise<void>((resolve, reject) => {
        requests.push({ changes, finish: resolve, fail: () => reject(new Error("offline")) });
      }),
    onStatus: (status) => statuses.push(status),
  });
  return { autosave, requests, statuses };
}
const settle = () => vi.advanceTimersByTimeAsync(0);

it("saves once, 2 seconds after the last change", async () => {
  const { autosave, requests, statuses } = setup();
  autosave.change({ text: "a" });
  await vi.advanceTimersByTimeAsync(1500);
  autosave.change({ text: "ab" });
  autosave.change({ title: "T" });
  await vi.advanceTimersByTimeAsync(1999);
  expect(requests).toHaveLength(0);
  await vi.advanceTimersByTimeAsync(1);
  expect(requests.map((r) => r.changes)).toEqual([{ text: "ab", title: "T" }]);
  requests[0]?.finish();
  await settle();
  expect(statuses.at(-1)).toBe("saved");
});

it("never runs two saves at once, and saves text typed during a save", async () => {
  const { autosave, requests, statuses } = setup();
  autosave.change({ text: "old" });
  const first = autosave.flush();
  autosave.change({ text: "new" });
  const second = autosave.flush();
  expect(requests).toHaveLength(1);
  requests[0]?.finish();
  await settle();
  expect(requests.map((r) => r.changes.text)).toEqual(["old", "new"]);
  expect(statuses.at(-1)).toBe("saving");
  requests[1]?.finish();
  expect(await Promise.all([first, second])).toEqual([true, true]);
});

it("keeps failed changes and sends them again without losing newer ones", async () => {
  const { autosave, requests, statuses } = setup();
  autosave.change({ title: "T", text: "old" });
  const result = autosave.flush();
  autosave.change({ text: "new" });
  requests[0]?.fail();
  expect(await result).toBe(false);
  expect(statuses.at(-1)).toBe("failed");
  void autosave.flush();
  expect(requests[1]?.changes).toEqual({ title: "T", text: "new" });
});

it("tries again after a failed save when the author types more", async () => {
  const { autosave, requests } = setup();
  autosave.change({ text: "a" });
  await vi.advanceTimersByTimeAsync(2000);
  requests[0]?.fail();
  await settle();
  autosave.change({ title: "T" });
  await vi.advanceTimersByTimeAsync(2000);
  expect(requests[1]?.changes).toEqual({ text: "a", title: "T" });
});

/** The end of the axis: a round number, not smaller than the largest value, that halves evenly. */
export function axisEnd(max: number): number {
  if (max <= 2) return 2;
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 4, 6, 8, 10].find((step) => step * power >= max) ?? 10;
  // One view cannot be cut in half.
  return Math.max(2, step * power);
}

/** Such as "45 s", "2 min" or "2 min 5 s". */
export function formatSeconds(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes === 0) return `${seconds} s`;
  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds} s`;
}

/** A share in percent. Zero of nothing is zero. */
export const percentOf = (part: number, whole: number) =>
  whole === 0 ? 0 : Math.round((part / whole) * 100);

const shortDay = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** Turns "2026-12-25" into "25 Dec". The API counts days in UTC. */
export const formatDay = (day: string) => shortDay.format(new Date(day));

export const viewCount = (views: number) =>
  `${views.toLocaleString("en-GB")} ${views === 1 ? "view" : "views"}`;

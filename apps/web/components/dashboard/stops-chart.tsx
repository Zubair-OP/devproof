import type { AuthorAnalytics } from "@devproof/shared";
import { percentOf, viewCount } from "@/lib/chart";

/** The names of STOP_POINTS in the shared package, in the same order. */
const NAMES = [
  "In the first quarter",
  "In the second quarter",
  "In the third quarter",
  "In the last quarter",
  "Read to the end",
];

/** One bar for each part of a post. Every number is written next to its bar. */
export function StopsChart({ stops, total }: { stops: AuthorAnalytics["stops"]; total: number }) {
  return (
    <ul className="grid gap-4">
      {stops.map(({ from, views }, index) => {
        const percent = percentOf(views, total);
        return (
          <li key={from}>
            <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
              <span className="font-heading font-semibold">{NAMES[index]}</span>
              <span className="text-muted-foreground tabular-nums">
                {percent}%, {viewCount(views)}
              </span>
            </p>
            <div aria-hidden className="mt-1.5 h-3 bg-muted">
              <div className="h-full rounded-r-sm bg-foreground" style={{ width: `${percent}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

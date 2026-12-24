"use client";

import type { AuthorAnalytics } from "@devproof/shared";
import { cn } from "cn";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { axisEnd, formatDay, viewCount } from "@/lib/chart";

type Days = AuthorAnalytics["viewsByDay"];

/** One column per day. The line above it shows the day under the pointer or the arrow keys. */
export function ViewsChart({ days }: { days: Days }) {
  const [picked, setPicked] = useState<number | null>(null);
  const end = axisEnd(Math.max(...days.map(({ views }) => views)));
  const last = days.length - 1;
  // The period can get shorter while a day is picked.
  const day = picked === null ? undefined : days[Math.min(picked, last)];

  function point(event: PointerEvent<HTMLDivElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(((event.clientX - left) / width) * days.length);
    setPicked(Math.min(last, Math.max(0, index)));
  }

  function move(event: KeyboardEvent) {
    const now = picked ?? last + 1;
    const next = {
      ArrowLeft: Math.max(0, now - 1),
      ArrowRight: Math.min(last, now + 1),
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setPicked(next);
  }

  return (
    <figure>
      <p aria-live="polite" className="min-h-6 text-sm text-muted-foreground">
        {day ? (
          <>
            <strong className="font-heading font-semibold text-foreground">
              {formatDay(day.day)}
            </strong>
            , {viewCount(day.views)}
          </>
        ) : (
          "Point at a day, or use the arrow keys, to see its number."
        )}
      </p>
      <div className="mt-3 flex gap-2">
        <div
          aria-hidden
          className="flex h-52 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums"
        >
          {[end, end / 2, 0].map((value) => (
            <span key={value} className="-my-2.5">
              {value.toLocaleString("en-GB")}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="group"
            tabIndex={0}
            aria-label="Views for each day. Use the arrow keys to go through the days."
            onKeyDown={move}
            onPointerMove={point}
            onPointerDown={point}
            onPointerLeave={(event) => event.pointerType === "mouse" && setPicked(null)}
            onBlur={() => setPicked(null)}
            className="relative flex h-52 touch-pan-y items-end border-b border-foreground"
          >
            <span aria-hidden className="absolute inset-x-0 top-0 border-t" />
            <span aria-hidden className="absolute inset-x-0 top-1/2 border-t" />
            {days.map(({ day: key, views }, index) => (
              <span
                key={key}
                aria-hidden
                className={cn(
                  "relative flex h-full flex-1 items-end justify-center",
                  days.length > 30 ? "px-px sm:px-0.5" : "px-0.5",
                  picked === index && "bg-muted",
                )}
              >
                {views > 0 && (
                  <span
                    className={cn(
                      "min-h-0.5 w-full max-w-6 rounded-t-sm",
                      picked === index ? "bg-primary" : "bg-foreground",
                    )}
                    style={{ height: `${(views / end) * 100}%` }}
                  />
                )}
              </span>
            ))}
          </div>
          <div aria-hidden className="mt-1 flex justify-between text-xs text-muted-foreground">
            <span>{formatDay(days[0]?.day ?? "")}</span>
            <span>{formatDay(days[Math.floor(last / 2)]?.day ?? "")}</span>
            <span>Today</span>
          </div>
        </div>
      </div>
      <ViewsTable days={days} />
    </figure>
  );
}

/** The same numbers as text, for everyone who cannot or does not want to read the chart. */
function ViewsTable({ days }: { days: Days }) {
  return (
    <details className="mt-3">
      <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm text-primary underline underline-offset-4 hover:no-underline">
        Show as a table
      </summary>
      <div tabIndex={0} role="region" aria-label="Table" className="max-h-72 overflow-y-auto">
        <table className="w-full max-w-sm text-left text-sm tabular-nums">
          <thead className="font-heading">
            <tr className="border-b">
              <th className="py-2">Day (UTC)</th>
              <th className="py-2 text-right">Views</th>
            </tr>
          </thead>
          <tbody>
            {days.toReversed().map(({ day, views }) => (
              <tr key={day} className="border-b">
                <td className="py-2">{formatDay(day)}</td>
                <td className="py-2 text-right">{views.toLocaleString("en-GB")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

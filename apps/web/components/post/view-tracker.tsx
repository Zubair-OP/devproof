"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { publicEnv } from "@/lib/env";
import { createReading, scrollDepth } from "@/lib/reading";
import { useMe } from "@/lib/use-me";

/** Also sends during a long visit, because a phone can close a page without telling it. */
const SEND_EVERY_SECONDS = 30;
const SIGNS_OF_LIFE = ["scroll", "pointermove", "pointerdown", "keydown"] as const;

interface ViewTrackerProps {
  postId: string;
  /** The username of the author, whose own visits do not count. */
  author: string;
  /** The text of the post. */
  children: ReactNode;
}

/** Counts the view, and measures the read time and how far down the text the reader gets. */
export function ViewTracker({ postId, author, children }: ViewTrackerProps) {
  const text = useRef<HTMLDivElement>(null);
  const { data: me, isPending } = useMe();
  const shouldCount = !isPending && me?.username !== author;

  useEffect(() => {
    if (!shouldCount) return;
    const reading = createReading();
    let lastSign = Date.now();
    let seconds = 0;

    const isVisible = () => document.visibilityState === "visible";
    const look = () => {
      if (!text.current || !isVisible()) return;
      const { top, height } = text.current.getBoundingClientRect();
      reading.reach(scrollDepth(top, height, window.innerHeight));
    };
    const send = () => {
      const news = reading.takeNews();
      if (!news) return;
      // Not with api(): a view never says who the user is. "keepalive" lets the browser finish
      // while the page closes. Counting is not worth an error message, so a failure is ignored.
      fetch(`${publicEnv.apiUrl}/api/v1/posts/${postId}/views`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(news),
        keepalive: true,
      }).catch(() => {});
    };

    const onSign = () => {
      lastSign = Date.now();
      look();
    };
    const onVisibility = () => {
      if (isVisible()) onSign();
      // A tab that was opened in the background is a view only when somebody looks at it.
      send();
    };

    if (isVisible()) {
      look();
      send();
    }
    const clock = setInterval(() => {
      look();
      reading.tick(isVisible(), Date.now() - lastSign);
      if (++seconds % SEND_EVERY_SECONDS === 0 && isVisible()) send();
    }, 1000);
    SIGNS_OF_LIFE.forEach((name) => window.addEventListener(name, onSign, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(clock);
      SIGNS_OF_LIFE.forEach((name) => window.removeEventListener(name, onSign));
      document.removeEventListener("visibilitychange", onVisibility);
      // The visitor went to another page of the site.
      if (isVisible()) send();
    };
  }, [postId, shouldCount]);

  return <div ref={text}>{children}</div>;
}

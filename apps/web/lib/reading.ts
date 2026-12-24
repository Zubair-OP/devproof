import { READ_SECONDS_MAX, type RecordViewInput } from "@devproof/shared";

/** After this time without a sign of the visitor, the clock stops. The tab may be forgotten. */
export const IDLE_MS = 60_000;

/** How much of the text has been on the screen, from 0 to 100. All numbers are in pixels. */
export function scrollDepth(textTop: number, textHeight: number, screenHeight: number): number {
  if (textHeight <= 0) return 0;
  const percent = Math.round(((screenHeight - textTop) / textHeight) * 100);
  return Math.min(100, Math.max(0, percent));
}

/** Follows one visit. Call `tick` once a second with what is true in that second. */
export function createReading() {
  const view: RecordViewInput = { readSeconds: 0, maxScroll: 0 };
  let sent: RecordViewInput | null = null;

  return {
    tick(isVisible: boolean, idleMs: number): void {
      if (!isVisible || idleMs >= IDLE_MS || view.readSeconds >= READ_SECONDS_MAX) return;
      view.readSeconds++;
    },
    reach(depth: number): void {
      view.maxScroll = Math.max(view.maxScroll, depth);
    },
    /** The numbers to send, or null when the server already has them. */
    takeNews(): RecordViewInput | null {
      if (sent?.readSeconds === view.readSeconds && sent.maxScroll === view.maxScroll) return null;
      sent = { ...view };
      return sent;
    },
  };
}

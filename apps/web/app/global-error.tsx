"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/report-error";

/**
 * The last safety net, for when the root layout itself breaks. It has no styles, fonts or theme of
 * the site, because those come from that layout.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => void reportError(error), [error]);

  return (
    <html lang="en" style={{ colorScheme: "light dark" }}>
      <body style={{ fontFamily: "system-ui, sans-serif", margin: "15vh auto", maxWidth: "34rem" }}>
        <title>Error | DevProof</title>
        <main style={{ padding: "0 1.25rem", lineHeight: 1.6 }}>
          <h1>DevProof did not load</h1>
          <p>Something broke on our side. Try again in a minute.</p>
          <button
            type="button"
            onClick={retry}
            style={{ font: "inherit", padding: "0.6rem 1.25rem", cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}

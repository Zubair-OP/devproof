"use client";

import { ErrorMessage } from "@/components/error-message";

/** For public pages. The layout of this folder keeps the header. */
export default function PublicError(props: { error: unknown; retry: () => void }) {
  return (
    <ErrorMessage
      message="The server did not answer. It may be starting, so try again in a minute."
      {...props}
    />
  );
}

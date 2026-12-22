"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authMessage } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";

/** Logs in with Google. The first login also creates the account. */
export function GoogleButton({ next = "/" }: { next?: string }) {
  const [isOpening, setIsOpening] = useState(false);

  async function openGoogle() {
    setIsOpening(true);
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", next);
    // On success the browser leaves this page, so only an error comes back here.
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback.href },
    });
    if (error) {
      toast.error(authMessage(error));
      setIsOpening(false);
    }
  }

  return (
    <div className="mt-6 grid gap-6">
      <p className="flex items-center gap-4 text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        or
      </p>
      <Button type="button" variant="outline" disabled={isOpening} onClick={openGoogle}>
        {isOpening ? "Opening Google" : "Continue with Google"}
      </Button>
    </div>
  );
}

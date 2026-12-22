"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useBecomeAuthor, useMe } from "@/lib/use-me";

/**
 * Opens the editor. A reader becomes an author first.
 * Visitors go to the login page, because proxy.ts protects the editor.
 */
export function StartWriting({ className }: { className?: string }) {
  const router = useRouter();
  const { data: me } = useMe();
  const becomeAuthor = useBecomeAuthor();

  if (me?.role !== "READER") {
    return (
      <Link href="/editor" className={className}>
        Start writing
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={className}
      disabled={becomeAuthor.isPending}
      onClick={() =>
        becomeAuthor.mutate(undefined, {
          onSuccess: () => {
            toast.success("You are an author now.");
            router.push("/editor");
          },
          onError: (error) => toast.error(error.message),
        })
      }
    >
      Start writing
    </button>
  );
}

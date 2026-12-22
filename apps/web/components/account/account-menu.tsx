"use client";

import { useQueryClient } from "@tanstack/react-query";
import { cn } from "cn";
import { LogOutIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { authMessage } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";
import { useMe } from "@/lib/use-me";

/** Shows "Log in" to visitors, and the settings link and log out button to users. */
export function AccountMenu() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me, isPending, isError } = useMe();

  if (isPending) return <Skeleton className="h-11 w-20" />;

  if (!me && !isError) {
    return (
      <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }))}>
        Log in
      </Link>
    );
  }

  async function logOut() {
    // "local" ends only this session, so other devices stay logged in.
    const { error } = await createClient().auth.signOut({ scope: "local" });
    if (error) {
      toast.error(authMessage(error));
      return;
    }
    queryClient.setQueryData(["me"], null);
    router.push("/");
  }

  return (
    <>
      {/* Without a profile the API is down. The settings page explains that. */}
      <Link href="/settings" className="mx-1 rounded-sm">
        <span className="sr-only">Settings</span>
        <Avatar name={me?.displayName ?? "?"} src={me?.avatarUrl ?? undefined} />
      </Link>
      <Button variant="ghost" size="icon" aria-label="Log out" onClick={logOut}>
        <LogOutIcon aria-hidden />
      </Button>
    </>
  );
}

"use client";

import { cn } from "cn";
import {
  BookmarkIcon,
  ChartColumnIcon,
  FileTextIcon,
  LogOutIcon,
  SettingsIcon,
  ShieldIcon,
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Avatar } from "@/components/ui/avatar";
import { buttonVariants } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuLink, MenuTrigger } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { authMessage } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";
import { useMe } from "@/lib/use-me";

/** Shows "Log in" to visitors, and a menu behind the photo to users. */
export function AccountMenu() {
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
    // A full page load clears the pages and data kept in memory. Without it, the next person on
    // this computer could open the editor and see this user's posts.
    window.location.assign("/");
  }

  return (
    <Menu>
      <MenuTrigger aria-label="Your account" className="mx-1 rounded-sm">
        <Avatar name={me?.displayName ?? "?"} src={me?.avatarUrl ?? undefined} />
      </MenuTrigger>
      <MenuContent>
        <MenuLink href="/bookmarks">
          <BookmarkIcon aria-hidden />
          Bookmarks
        </MenuLink>
        {me?.role !== "READER" && (
          <>
            <MenuLink href="/editor">
              <FileTextIcon aria-hidden />
              Your posts
            </MenuLink>
            <MenuLink href="/dashboard">
              <ChartColumnIcon aria-hidden />
              Dashboard
            </MenuLink>
          </>
        )}
        {me?.role === "ADMIN" && (
          <MenuLink href="/admin">
            <ShieldIcon aria-hidden />
            Admin
          </MenuLink>
        )}
        {/* Without a profile the API is down. The settings page explains that. */}
        <MenuLink href="/settings">
          <SettingsIcon aria-hidden />
          Settings
        </MenuLink>
        <MenuItem onClick={() => void logOut()}>
          <LogOutIcon aria-hidden />
          Log out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

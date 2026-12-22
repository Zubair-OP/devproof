"use client";

import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";

/** Shows the photo, or the initials when there is no photo or it fails to load. */
export function Avatar({ name, src }: { name: string; src?: string }) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

  // The name is always written next to the avatar, so screen readers can skip it.
  return (
    <AvatarPrimitive.Root
      aria-hidden
      className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-sm bg-foreground font-heading text-sm font-bold text-background"
    >
      {src && <AvatarPrimitive.Image src={src} alt="" className="size-full object-cover" />}
      <AvatarPrimitive.Fallback>{initials}</AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}

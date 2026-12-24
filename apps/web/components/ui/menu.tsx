"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import Link from "next/link";
import type { ReactNode } from "react";

export const Menu = MenuPrimitive.Root;
export const MenuTrigger = MenuPrimitive.Trigger;

const itemStyles =
  "flex min-h-11 cursor-pointer items-center gap-3 px-4 font-heading text-[1rem] font-medium outline-none select-none data-highlighted:bg-muted data-highlighted:text-primary dark:data-highlighted:bg-border [&_svg]:size-[1.1em]";

/** The popup itself. Base UI adds the arrow keys, and closes it with Escape. */
export function MenuContent({ children }: { children: ReactNode }) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Positioner align="end" sideOffset={6} className="z-50 outline-none">
        <MenuPrimitive.Popup className="min-w-52 rounded-lg border bg-popover py-1 shadow-popup outline-none data-open:animate-in data-open:fade-in-0">
          {children}
        </MenuPrimitive.Popup>
      </MenuPrimitive.Positioner>
    </MenuPrimitive.Portal>
  );
}

export function MenuLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <MenuPrimitive.LinkItem closeOnClick render={<Link href={href} />} className={itemStyles}>
      {children}
    </MenuPrimitive.LinkItem>
  );
}

export function MenuItem({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <MenuPrimitive.Item onClick={onClick} className={itemStyles}>
      {children}
    </MenuPrimitive.Item>
  );
}

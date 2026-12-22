"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";

export function ThemeSwitch() {
  const { resolvedTheme, setTheme } = useTheme();

  // The server does not know the theme, so CSS picks the icon and the label stays the same.
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Switch light and dark mode"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <MoonIcon aria-hidden className="dark:hidden" />
      <SunIcon aria-hidden className="hidden dark:block" />
    </Button>
  );
}

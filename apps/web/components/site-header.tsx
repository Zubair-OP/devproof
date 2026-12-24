import { cn } from "cn";
import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { AccountMenu } from "@/components/account/account-menu";
import { StartWriting } from "@/components/start-writing";
import { ThemeSwitch } from "@/components/theme-switch";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="mx-auto w-full max-w-page px-5 sm:px-8 xl:px-0">
      <div className="flex min-h-17 items-center gap-1 border-b-3 border-foreground">
        <Link
          href="/"
          className="mr-auto flex min-h-11 items-center font-heading text-xl font-bold tracking-tight"
        >
          DevProof
        </Link>
        <Link
          href="/search"
          aria-label="Search"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
        >
          <SearchIcon aria-hidden />
        </Link>
        <ThemeSwitch />
        <AccountMenu />
        <StartWriting className={cn(buttonVariants(), "ml-2 hidden sm:inline-flex")} />
      </div>
    </header>
  );
}

import type { Metadata } from "next";
import { SiteShell } from "@/components/site-shell";

export const metadata: Metadata = { robots: { index: false } };

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <SiteShell>
      <div className="mx-auto max-w-md py-10 sm:py-14">{children}</div>
    </SiteShell>
  );
}

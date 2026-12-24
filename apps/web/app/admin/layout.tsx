import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/admin-shell";
import { SiteShell } from "@/components/site-shell";

export const metadata: Metadata = { robots: { index: false } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <SiteShell>
      <div className="py-10 sm:py-14">
        <AdminShell>{children}</AdminShell>
      </div>
    </SiteShell>
  );
}

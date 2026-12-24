import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/dashboard";
import { SiteShell } from "@/components/site-shell";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default function DashboardPage() {
  return (
    <SiteShell>
      <div className="py-10 sm:py-14">
        <h1 className="mb-6 text-3xl">Dashboard</h1>
        <Dashboard />
      </div>
    </SiteShell>
  );
}

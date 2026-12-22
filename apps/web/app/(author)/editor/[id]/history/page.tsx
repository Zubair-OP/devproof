import type { Metadata } from "next";
import { VersionHistory } from "@/components/editor/version-history";
import { SiteShell } from "@/components/site-shell";

export const metadata: Metadata = { title: "Version history", robots: { index: false } };

export default async function HistoryPage({ params }: PageProps<"/editor/[id]/history">) {
  return (
    <SiteShell>
      <div className="py-10 sm:py-14">
        <VersionHistory postId={(await params).id} />
      </div>
    </SiteShell>
  );
}

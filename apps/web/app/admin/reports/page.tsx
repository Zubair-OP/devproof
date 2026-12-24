import type { Metadata } from "next";
import { ReportList } from "@/components/admin/report-list";

export const metadata: Metadata = { title: "Reports, admin" };

export default function AdminReportsPage() {
  return (
    <>
      <h1 className="mb-6 text-3xl">Reports</h1>
      <ReportList />
    </>
  );
}

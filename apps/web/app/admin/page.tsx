import { redirect } from "next/navigation";

/** Reports come first, because they wait for an answer. */
export default function AdminPage() {
  redirect("/admin/reports");
}

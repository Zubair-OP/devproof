import type { Metadata } from "next";
import { UserList } from "@/components/admin/user-list";

export const metadata: Metadata = { title: "Users, admin" };

export default function AdminUsersPage() {
  return (
    <>
      <h1 className="mb-6 text-3xl">Users</h1>
      <UserList />
    </>
  );
}

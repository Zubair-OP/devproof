"use client";

import { ROLES, type AdminUser, type Role } from "@devproof/shared";
import { BanIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AdminList, AdminSearch, RowActions, RowText } from "@/components/admin/admin-list";
import { Avatar } from "@/components/ui/avatar";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { useAdminList, useUpdateUser } from "@/lib/admin";
import { formatDateTime } from "@/lib/format-date";

const ROLE_NAME: Record<Role, string> = { READER: "Reader", AUTHOR: "Author", ADMIN: "Admin" };
const ROLE_EFFECT: Record<Role, string> = {
  READER: "can comment, but cannot write posts. Posts that are published stay online",
  AUTHOR: "can write and publish posts",
  ADMIN: "can remove any post or comment, ban users and change roles",
};

export function UserList() {
  const [q, setQ] = useState("");
  const list = useAdminList("users", { q });

  return (
    <>
      <AdminSearch label="Name or username" onSearch={setQ} />
      <AdminList
        list={list}
        empty={{ title: "No user found", message: "Try a shorter part of the name." }}
      >
        {(user) => <UserRow user={user} />}
      </AdminList>
    </>
  );
}

function UserRow({ user }: { user: AdminUser }) {
  const update = useUpdateUser();
  const name = user.displayName;

  return (
    <>
      <RowText>
        <div className="flex items-start gap-4">
          <Avatar name={name} src={user.avatarUrl ?? undefined} />
          <div className="min-w-0">
            <h2 className="text-xl break-words">
              <Link href={`/authors/${user.username}`} className="hover:text-primary">
                {name}
              </Link>
            </h2>
            <p className="text-sm break-words text-muted-foreground">
              <span className="font-mono">@{user.username}</span>, joined{" "}
              {formatDateTime(user.createdAt)}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
              <span className="font-heading font-semibold text-foreground">
                {ROLE_NAME[user.role]}
              </span>
              {user.isBanned && (
                <span className="inline-flex items-center gap-1 font-heading font-semibold text-broken">
                  <BanIcon aria-hidden className="size-4" />
                  Banned
                </span>
              )}
              <span>
                {user.publishedPosts} published, {user.comments}{" "}
                {user.comments === 1 ? "comment" : "comments"}
              </span>
            </p>
          </div>
        </div>
      </RowText>
      <RowActions>
        {ROLES.filter((role) => role !== user.role && !(role === "ADMIN" && user.isBanned)).map(
          (role) => (
            <ConfirmButton
              key={role}
              title={`Make ${name} ${role === "READER" ? "a reader" : `an ${role.toLowerCase()}`}?`}
              description={`${name} (@${user.username}) is ${ROLE_NAME[user.role].toLowerCase()} now. After this, the user ${ROLE_EFFECT[role]}.`}
              action={`Make ${role.toLowerCase()}`}
              isDangerous={role === "ADMIN" || user.role === "ADMIN"}
              success={`${name} is now ${role === "READER" ? "a reader" : `an ${role.toLowerCase()}`}.`}
              onConfirm={() => update.mutateAsync({ id: user.id, change: { role } })}
            >
              Make {role.toLowerCase()}
              <span className="sr-only">: {name}</span>
            </ConfirmButton>
          ),
        )}
        <ConfirmButton
          title={user.isBanned ? `Lift the ban of ${name}?` : `Ban ${name}?`}
          description={
            user.isBanned
              ? `${name} (@${user.username}) can write, comment and like again.`
              : `${name} (@${user.username}) can still read, but cannot write, comment, like or report. Posts that are published stay online until you archive them.`
          }
          action={user.isBanned ? "Lift ban" : "Ban user"}
          isDangerous={!user.isBanned}
          success={user.isBanned ? "The ban is lifted." : `${name} is banned.`}
          onConfirm={() =>
            update.mutateAsync({ id: user.id, change: { isBanned: !user.isBanned } })
          }
        >
          {user.isBanned ? "Lift ban" : "Ban"}
          <span className="sr-only">: {name}</span>
        </ConfirmButton>
      </RowActions>
    </>
  );
}

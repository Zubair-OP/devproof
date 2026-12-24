"use client";

import { useState } from "react";
import { AdminList, AdminSearch, RowActions, RowText } from "@/components/admin/admin-list";
import { DeleteCommentButton, PostTitle } from "@/components/admin/content-actions";
import { useAdminList } from "@/lib/admin";
import { formatDateTime } from "@/lib/format-date";

export function AdminCommentList() {
  const [q, setQ] = useState("");
  const list = useAdminList("comments", { q });

  return (
    <>
      <AdminSearch label="Text or username" onSearch={setQ} />
      <AdminList
        list={list}
        empty={{ title: "No comment found", message: "New comments of readers show up here." }}
      >
        {({ id, body, author, createdAt, post }) => (
          <>
            <RowText>
              <p className="max-w-prose break-words whitespace-pre-line">{body}</p>
              <p className="mt-2 text-sm break-words text-muted-foreground">
                {author.displayName} <span className="font-mono">@{author.username}</span>,{" "}
                {formatDateTime(createdAt)}, on <PostTitle post={post} />
              </p>
            </RowText>
            <RowActions>
              <DeleteCommentButton id={id} author={author.displayName} />
            </RowActions>
          </>
        )}
      </AdminList>
    </>
  );
}

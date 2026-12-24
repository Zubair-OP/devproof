"use client";

import { useState } from "react";
import { AdminList, AdminSearch, RowActions, RowText } from "@/components/admin/admin-list";
import { PostButtons, PostTitle } from "@/components/admin/content-actions";
import { useAdminList } from "@/lib/admin";
import { formatDateTime } from "@/lib/format-date";

export function AdminPostList() {
  const [q, setQ] = useState("");
  const list = useAdminList("posts", { q });

  return (
    <>
      <AdminSearch label="Title or username" onSearch={setQ} />
      <AdminList
        list={list}
        empty={{
          title: "No post found",
          message: "Only published and archived posts are here. Drafts are private.",
        }}
      >
        {(post) => (
          <>
            <RowText>
              <h2 className="text-xl break-words">
                <PostTitle post={post} />
              </h2>
              <p className="mt-1 text-sm break-words text-muted-foreground">
                {post.author.displayName} <span className="font-mono">@{post.author.username}</span>
                , first published {formatDateTime(post.publishedAt)}
              </p>
            </RowText>
            <RowActions>
              <PostButtons post={post} />
            </RowActions>
          </>
        )}
      </AdminList>
    </>
  );
}

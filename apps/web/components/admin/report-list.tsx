"use client";

import { REPORT_STATUSES, type AdminReport, type ReportStatus } from "@devproof/shared";
import { useState } from "react";
import { toast } from "sonner";
import { AdminList, RowActions, RowText } from "@/components/admin/admin-list";
import { DeleteCommentButton, PostButtons, PostTitle } from "@/components/admin/content-actions";
import { REPORT_REASON_NAMES } from "@/components/report-dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { useAdminList, useUpdateReport } from "@/lib/admin";
import { formatDateTime } from "@/lib/format-date";

const STATUS_NAME: Record<ReportStatus, string> = {
  OPEN: "Open",
  RESOLVED: "Resolved",
  DISMISSED: "Dismissed",
};
const EMPTY: Record<ReportStatus, string> = {
  OPEN: "Nothing waits for you.",
  RESOLVED: "Reports that you mark as resolved show up here.",
  DISMISSED: "Reports that you dismiss show up here.",
};

export function ReportList() {
  const [status, setStatus] = useState<ReportStatus>("OPEN");
  const list = useAdminList("reports", { status });

  return (
    <>
      <div className="mb-6 max-w-60">
        <Field id="report-status" label="Status">
          <Select
            id="report-status"
            value={status}
            options={REPORT_STATUSES.map((value) => ({ value, label: STATUS_NAME[value] }))}
            onValueChange={(value) => setStatus(value as ReportStatus)}
          />
        </Field>
      </div>
      <AdminList
        list={list}
        empty={{ title: `No ${STATUS_NAME[status].toLowerCase()} reports`, message: EMPTY[status] }}
      >
        {(report) => <ReportRow report={report} />}
      </AdminList>
    </>
  );
}

function ReportRow({ report }: { report: AdminReport }) {
  const update = useUpdateReport();
  const { post, comment } = report;

  // No question before these. Both can be taken back with one click.
  const button = (status: ReportStatus, text: string, done: string) => (
    <Button
      variant="ghost"
      disabled={update.isPending}
      onClick={() =>
        update.mutate(
          { id: report.id, status },
          {
            onSuccess: () => toast.success(done),
            onError: (error) => toast.error(error.message),
          },
        )
      }
    >
      {text}
    </Button>
  );

  return (
    <>
      <RowText>
        <h2 className="text-xl">{REPORT_REASON_NAMES[report.reason]}</h2>
        {report.note && (
          <p className="mt-1 max-w-prose break-words whitespace-pre-line">{report.note}</p>
        )}
        <p className="mt-1 text-sm break-words text-muted-foreground">
          Reported by {report.reporter.displayName}{" "}
          <span className="font-mono">@{report.reporter.username}</span>,{" "}
          {formatDateTime(report.createdAt)}
        </p>
        <div className="mt-3 border-l-3 border-input pl-4 text-sm break-words">
          {post && (
            <p>
              Post <PostTitle post={post} /> by {post.author.displayName}{" "}
              <span className="font-mono">@{post.author.username}</span>
            </p>
          )}
          {comment && (
            <>
              <p>
                Comment by {comment.author.displayName}{" "}
                <span className="font-mono">@{comment.author.username}</span> on{" "}
                <PostTitle post={comment.post} />
              </p>
              <p className="mt-1 max-w-prose whitespace-pre-line text-muted-foreground">
                {comment.body ?? "This comment is deleted."}
              </p>
            </>
          )}
        </div>
      </RowText>
      <RowActions>
        {report.status === "OPEN" ? (
          <>
            {button("RESOLVED", "Resolve", "The report is resolved.")}
            {button("DISMISSED", "Dismiss", "The report is dismissed.")}
          </>
        ) : (
          button("OPEN", "Open again", "The report is open again.")
        )}
        {post && <PostButtons post={post} />}
        {comment?.body != null && (
          <DeleteCommentButton id={comment.id} author={comment.author.displayName} />
        )}
      </RowActions>
    </>
  );
}

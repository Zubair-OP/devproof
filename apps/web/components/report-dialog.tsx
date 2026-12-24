"use client";

import { REPORT_NOTE_MAX, REPORT_REASONS, type ReportReason } from "@devproof/shared";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/auth/auth-page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useReport } from "@/lib/community";

/** The admin page shows the same names. */
export const REPORT_REASON_NAMES: Record<ReportReason, string> = {
  SPAM: "Spam or advertising",
  ABUSIVE: "Abusive or hateful",
  HARMFUL: "Wrong or harmful",
  OTHER: "Something else",
};

interface ReportDialogProps {
  target: { postId: string } | { commentId: string };
  what: "post" | "comment";
  onClose: () => void;
}

/** Render it only while it is open, so it starts empty every time. */
export function ReportDialog({ target, what, onClose }: ReportDialogProps) {
  const report = useReport();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState("");
  const [isMissing, setIsMissing] = useState(false);

  function send(event: FormEvent) {
    event.preventDefault();
    if (!reason) {
      setIsMissing(true);
      return;
    }
    report.mutate(
      { ...target, reason, note },
      {
        onSuccess: () => {
          toast.success("Thank you. Your report is sent.");
          onClose();
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        title={`Report this ${what}`}
        description="Only the DevProof team sees your report."
      >
        <form onSubmit={send} noValidate className="grid gap-5">
          <FormError>{isMissing ? "Choose a reason." : report.error?.message}</FormError>
          <fieldset>
            <legend className="font-heading text-[1rem] font-semibold">What is wrong?</legend>
            {REPORT_REASONS.map((value) => (
              <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="reason"
                  value={value}
                  checked={reason === value}
                  onChange={() => {
                    setReason(value);
                    setIsMissing(false);
                  }}
                  className="size-5 accent-primary"
                />
                {REPORT_REASON_NAMES[value]}
              </label>
            ))}
          </fieldset>
          <Field id="report-note" label="More details (optional)">
            <Textarea
              id="report-note"
              maxLength={REPORT_NOTE_MAX}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
            <Button type="submit" disabled={report.isPending}>
              {report.isPending ? "Sending" : "Send report"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

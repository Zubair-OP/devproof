import type { SnippetStatus } from "@devproof/shared";
import { cn } from "cn";
import { CheckIcon, MinusIcon, XIcon } from "lucide-react";

const looks = {
  WORKING: { label: "Working", Icon: CheckIcon, color: "text-working", cell: "bg-working" },
  BROKEN: { label: "Broken", Icon: XIcon, color: "text-broken", cell: "bg-broken" },
  NOT_CHECKED: { label: "Not checked", Icon: MinusIcon, color: "text-unchecked", cell: "" },
};

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "UTC",
});

interface VerificationBadgeProps {
  status: SnippetStatus;
  /** Time of the last real check, or null when the code was never checked. */
  checkedAt: string | null;
  /** Shown in place of "No check has run". */
  note?: string;
}

/** The inspection stamp. Icon, word and frame all change, so color is never the only sign. */
export function VerificationBadge({
  status,
  checkedAt,
  note = "No check has run",
}: VerificationBadgeProps) {
  const { label, Icon, color, cell } = looks[status];

  return (
    <div
      className={cn(
        "inline-flex rounded-md border-2 border-current font-heading",
        color,
        status === "NOT_CHECKED" && "border-dashed",
      )}
    >
      <span className={cn("grid w-11 place-items-center", cell)}>
        <Icon
          aria-hidden
          strokeWidth={3}
          className={cn("size-5.5", status !== "NOT_CHECKED" && "text-background")}
        />
      </span>
      <span className="py-1.5 pr-3.5 pl-3">
        <strong className="block text-[1.125rem] leading-tight font-bold">{label}</strong>
        <span className="block text-xs text-muted-foreground">
          {checkedAt ? (
            <>
              Checked <time dateTime={checkedAt}>{timeFormat.format(new Date(checkedAt))} UTC</time>
            </>
          ) : (
            note
          )}
        </span>
      </span>
    </div>
  );
}

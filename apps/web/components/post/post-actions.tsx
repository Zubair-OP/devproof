"use client";

import { cn } from "cn";
import { BookmarkIcon, FlagIcon, HeartIcon, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ReportDialog } from "@/components/report-dialog";
import { Button } from "@/components/ui/button";
import { useReact, useReactions } from "@/lib/community";
import { useLoginLink } from "@/lib/use-login-link";
import { useMe } from "@/lib/use-me";

/** Like and bookmark. With `canReport` also the report button. */
export function PostActions({ postId, canReport }: { postId: string; canReport?: boolean }) {
  const { data: me } = useMe();
  const { data: reactions, isError, refetch } = useReactions(postId);
  const [isReporting, setIsReporting] = useState(false);
  const router = useRouter();
  const loginLink = useLoginLink();

  return (
    <div className="-ml-3 flex flex-wrap items-center gap-x-1">
      <ReactionButton
        postId={postId}
        kind="like"
        icon={HeartIcon}
        isOn={reactions?.liked}
        count={reactions?.likeCount}
      />
      <ReactionButton
        postId={postId}
        kind="bookmark"
        icon={BookmarkIcon}
        isOn={reactions?.bookmarked}
      />
      {canReport && (
        <Button
          variant="ghost"
          className="px-3"
          onClick={() => (me === null ? router.push(loginLink) : setIsReporting(true))}
        >
          <FlagIcon aria-hidden />
          Report
        </Button>
      )}
      {isError && (
        <p role="alert" className="pl-3 text-sm text-muted-foreground">
          Likes did not load.{" "}
          <button
            type="button"
            className="min-h-11 text-primary underline underline-offset-4 hover:no-underline"
            onClick={() => void refetch()}
          >
            Try again
          </button>
        </p>
      )}
      {isReporting && (
        <ReportDialog target={{ postId }} what="post" onClose={() => setIsReporting(false)} />
      )}
    </div>
  );
}

interface ReactionButtonProps {
  postId: string;
  kind: "like" | "bookmark";
  icon: LucideIcon;
  /** Undefined until the server has answered. */
  isOn?: boolean;
  count?: number;
}

/** The second click of a double click comes sooner than this. */
const DOUBLE_CLICK_MS = 500;

function ReactionButton({ postId, kind, icon: Icon, isOn, count }: ReactionButtonProps) {
  const { data: me } = useMe();
  const react = useReact(postId);
  const router = useRouter();
  const loginLink = useLoginLink();
  const lastClick = useRef(-Infinity);

  function click(time: number) {
    // Without this, a double click would like the post and take the like back.
    const isDouble = time - lastClick.current < DOUBLE_CLICK_MS;
    lastClick.current = time;
    if (isDouble || react.isPending) return;

    if (me === null) {
      router.push(loginLink);
      return;
    }
    react.mutate({ kind, isOn: !isOn }, { onError: (error) => toast.error(error.message) });
  }

  return (
    <Button
      variant="ghost"
      className="px-3"
      aria-pressed={isOn ?? false}
      disabled={isOn === undefined}
      onClick={(event) => click(event.timeStamp)}
    >
      <Icon aria-hidden className={cn(isOn && "fill-current text-primary")} />
      {kind === "like" ? "Like" : "Bookmark"}
      {count !== undefined && (
        <>
          <span aria-hidden className="tabular-nums">
            {count}
          </span>
          <span className="sr-only">, {count === 1 ? "1 like" : `${count} likes`}</span>
        </>
      )}
    </Button>
  );
}

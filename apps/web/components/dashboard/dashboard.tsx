"use client";

import {
  ANALYTICS_DAYS,
  type AnalyticsDays,
  type AuthorAnalytics,
  type TopPost,
} from "@devproof/shared";
import { cn } from "cn";
import { XIcon } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { StopsChart } from "@/components/dashboard/stops-chart";
import { ViewsChart } from "@/components/dashboard/views-chart";
import { StartWriting } from "@/components/start-writing";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalytics } from "@/lib/analytics";
import { formatSeconds, viewCount } from "@/lib/chart";
import { useMe } from "@/lib/use-me";

export function Dashboard() {
  const me = useMe();
  const isAuthor = me.data != null && me.data.role !== "READER";
  const [days, setDays] = useState<AnalyticsDays>(30);
  const analytics = useAnalytics(days, isAuthor);

  if (me.data?.role === "READER") {
    return (
      <EmptyState
        title="You are not an author yet"
        message="Become an author to publish posts and see how people read them."
        action={<StartWriting className={cn(buttonVariants())} />}
      />
    );
  }
  if (me.isPending || (isAuthor && analytics.isPending)) {
    return (
      <div role="status" className="grid gap-8">
        <span className="sr-only">Loading your numbers</span>
        <Skeleton className="h-11 w-64" />
        <Skeleton className="h-24" />
        <Skeleton className="h-72" />
      </div>
    );
  }
  if (!analytics.data) {
    return (
      <EmptyState
        tone="error"
        title="Your numbers did not load"
        message="The server did not answer. Nothing is lost."
        action={
          <Button onClick={() => void (isAuthor ? analytics.refetch() : me.refetch())}>
            Try again
          </Button>
        }
      />
    );
  }

  const { data, isPlaceholderData } = analytics;
  return (
    <>
      {data.brokenPosts.length > 0 && <BrokenPosts posts={data.brokenPosts} />}
      <PeriodSwitch days={days} onChange={setDays} />
      <div aria-busy={isPlaceholderData} className={cn(isPlaceholderData && "opacity-60")}>
        <Numbers data={data} />
      </div>
    </>
  );
}

function PeriodSwitch({
  days,
  onChange,
}: {
  days: AnalyticsDays;
  onChange: (days: AnalyticsDays) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">Period</legend>
      <div className="flex flex-wrap gap-x-6 border-b">
        {ANALYTICS_DAYS.map((option) => (
          <label
            key={option}
            className="-mb-px flex min-h-11 cursor-pointer items-center border-b-3 border-transparent font-heading text-[1rem] font-semibold text-muted-foreground hover:text-foreground has-checked:border-primary has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              name="period"
              className="sr-only"
              checked={days === option}
              onChange={() => onChange(option)}
            />
            {option} days
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Numbers({ data }: { data: AuthorAnalytics }) {
  if (data.views === 0) {
    return (
      <div className="mt-8">
        <EmptyState
          title="No views in this period"
          message="Views show up here as soon as somebody opens one of your published posts. Your own visits do not count."
          action={
            <Link href="/editor" className={buttonVariants()}>
              Your posts
            </Link>
          }
        />
      </div>
    );
  }
  return (
    <>
      <dl className="mt-8 flex flex-wrap gap-x-16 gap-y-5">
        <Figure name="Views" value={data.views.toLocaleString("en-GB")} />
        <Figure name="Average read time" value={formatSeconds(data.averageReadSeconds ?? 0)} />
      </dl>
      <Section title="Views over time">
        <ViewsChart days={data.viewsByDay} />
      </Section>
      <div className="grid gap-x-16 lg:grid-cols-2">
        <Section title="Where readers stop">
          <StopsChart stops={data.stops} total={data.views} />
        </Section>
        <Section title="Top posts">
          <ol>
            {data.topPosts.map((post) => (
              <TopPostRow key={post.id} post={post} />
            ))}
          </ol>
        </Section>
      </div>
      <p className="mt-10 max-w-prose text-sm text-muted-foreground">
        A visitor counts once a day for each post. Days start at midnight UTC. Your own visits do
        not count while you are logged in.
      </p>
    </>
  );
}

function Figure({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{name}</dt>
      <dd className="font-heading text-3xl font-bold">{value}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 min-w-0 border-t-3 border-foreground pt-5">
      <h2 className="mb-4 text-2xl">{title}</h2>
      {children}
    </section>
  );
}

function TopPostRow({ post }: { post: TopPost }) {
  return (
    <li className="border-b py-3 first:pt-0">
      <h3 className="text-[1.125rem] leading-tight break-words">
        {post.isPublished ? (
          <Link href={`/posts/${post.slug}`} className="hover:text-primary">
            {post.title}
          </Link>
        ) : (
          <>
            {post.title} <span className="font-normal text-muted-foreground">(archived)</span>
          </>
        )}
      </h3>
      <p className="mt-1 text-sm text-muted-foreground">
        <strong className="font-heading font-semibold text-foreground">
          {viewCount(post.views)}
        </strong>
        , read for {formatSeconds(post.averageReadSeconds)} and down to {post.averageScroll}% on
        average
      </p>
    </li>
  );
}

/** First on the page, because it is the only part that asks the author to do something. */
function BrokenPosts({ posts }: { posts: AuthorAnalytics["brokenPosts"] }) {
  return (
    <section className="mb-8 border-l-3 border-broken pl-5">
      <h2 className="flex items-center gap-2 text-xl text-broken">
        <XIcon aria-hidden strokeWidth={3} className="size-5 shrink-0" />
        Broken code
      </h2>
      <p className="mt-1 max-w-prose text-muted-foreground">
        These blocks failed in the last daily check. Fix the code and publish the post again.
      </p>
      <ul className="mt-2">
        {posts.map(({ id, title, snippets }) => (
          <li key={id} className="py-1.5 break-words">
            {/* A full page load. The beforeunload part of the editor explains why. */}
            <a
              href={`/editor/${id}`}
              className="font-heading text-[1.125rem] font-semibold underline underline-offset-4 hover:text-primary"
            >
              {title}
            </a>
            <span className="ml-3 font-mono text-sm">{snippets.join(", ")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

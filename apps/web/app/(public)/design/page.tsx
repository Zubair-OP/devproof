import type { PublicPostSummary } from "@devproof/shared";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PostCard, PostCardSkeleton } from "@/components/post/post-card";
import { VerificationBadge } from "@/components/snippet/verification-badge";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TagList } from "@/components/ui/tag";
import { Textarea } from "@/components/ui/textarea";
import { ToastButtons } from "./toast-buttons";

export const metadata: Metadata = { title: "Components", robots: { index: false } };

const samplePost: PublicPostSummary = {
  slug: "sample",
  title: "Color your terminal output with chalk",
  excerpt: "A small logger for scripts that prints success in green and problems in red.",
  publishedAt: "2026-12-02T09:00:00Z",
  updatedAt: "2026-12-02T09:00:00Z",
  tags: ["node", "cli"],
  author: { username: "omar-farooq", displayName: "Omar Farooq", bio: null, avatarUrl: null },
  readingMinutes: 1,
  check: { status: "BROKEN", checkedAt: "2026-12-22T02:11:00Z", working: 2, broken: 1, total: 3 },
};

/** All components in one place, to check them by eye. It does not exist in production. */
export default function DesignPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <>
      <h1 className="pt-8 text-3xl">Components</h1>

      <Section title="Verification badge">
        <VerificationBadge status="WORKING" checkedAt="2026-12-22T02:10:00Z" />
        <VerificationBadge status="BROKEN" checkedAt="2026-12-22T02:11:00Z" />
        <VerificationBadge status="NOT_CHECKED" checkedAt={null} />
      </Section>

      <Section title="Buttons">
        <Button>Publish</Button>
        <Button variant="outline">Run</Button>
        <Button variant="ghost">Cancel</Button>
        <Button variant="destructive">Delete post</Button>
        <Button disabled>Saving</Button>
        <Button variant="outline" size="sm">
          Small
        </Button>
      </Section>

      <Section title="Form fields">
        <div className="grid w-full gap-6 md:grid-cols-2">
          <Field id="d-name" label="Display name" hint="Shown on your posts.">
            <Input id="d-name" aria-describedby="d-name-note" placeholder="Sana Malik" />
          </Field>
          <Field id="d-user" label="Username" error="This username is taken. Try another one.">
            <Input id="d-user" aria-describedby="d-user-note" aria-invalid defaultValue="sana" />
          </Field>
          <Field id="d-role" label="Role">
            <Select
              id="d-role"
              defaultValue="reader"
              options={[
                { value: "reader", label: "Reader" },
                { value: "author", label: "Author" },
                { value: "admin", label: "Admin" },
              ]}
            />
          </Field>
          <Field id="d-bio" label="Bio">
            <Textarea id="d-bio" />
          </Field>
        </div>
      </Section>

      <Section title="Dialog and toast">
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>Open dialog</DialogTrigger>
          <DialogContent title="Delete this post?" description="You cannot undo this.">
            <div className="flex justify-end gap-2">
              <DialogClose render={<Button variant="ghost" />}>Keep it</DialogClose>
              <DialogClose render={<Button variant="destructive" />}>Delete post</DialogClose>
            </div>
          </DialogContent>
        </Dialog>
        <ToastButtons />
      </Section>

      <Section title="Tabs">
        <Tabs defaultValue="posts" className="w-full">
          <TabsList aria-label="Profile">
            <TabsTrigger value="posts">Posts</TabsTrigger>
            <TabsTrigger value="drafts">Drafts</TabsTrigger>
          </TabsList>
          <TabsContent value="posts">Published posts are listed here.</TabsContent>
          <TabsContent value="drafts">Drafts are listed here.</TabsContent>
        </Tabs>
      </Section>

      <Section title="Avatar and tags">
        <Avatar name="Sana Malik" />
        <TagList tags={["javascript", "node", "zod"]} />
      </Section>

      <Section title="Post card: ready and loading">
        <div className="grid w-full md:grid-cols-2 md:gap-x-12">
          <PostCard post={samplePost} />
          <PostCardSkeleton />
        </div>
      </Section>

      <Section title="Empty and error states">
        <div className="grid w-full gap-8 md:grid-cols-2">
          <EmptyState
            title="No bookmarks yet"
            message="Save a post and it will wait for you here."
            action={<Button variant="outline">Find a post</Button>}
          />
          <EmptyState
            tone="error"
            title="Posts did not load"
            message="The server did not answer. Check your connection and try again."
            action={<Button variant="outline">Try again</Button>}
          />
        </div>
      </Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 border-t-3 border-foreground pt-5">
      <h2 className="text-xl">{title}</h2>
      <div className="mt-5 flex flex-wrap items-center gap-4">{children}</div>
    </section>
  );
}

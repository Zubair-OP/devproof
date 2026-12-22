"use client";

import { NotReadyButton } from "@/components/not-ready-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function PublishDialog({ excerpt, tags }: { excerpt: string; tags: string[] }) {
  return (
    <Dialog>
      <DialogTrigger render={<Button />}>Publish</DialogTrigger>
      <DialogContent
        title="Publish this post"
        description="Readers see this version until you publish again."
      >
        <div className="grid gap-5">
          <Field id="excerpt" label="Excerpt" hint="One or two sentences for the post list.">
            <Textarea id="excerpt" aria-describedby="excerpt-note" defaultValue={excerpt} />
          </Field>
          <Field id="tags" label="Tags" hint="Separate tags with commas.">
            <Input id="tags" aria-describedby="tags-note" defaultValue={tags.join(", ")} />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
            <NotReadyButton>Publish post</NotReadyButton>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

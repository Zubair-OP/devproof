"use client";

import {
  CHANGE_NOTE_MAX,
  EXCERPT_MAX,
  tagsSchema,
  type EditablePost,
  type UpdatePostInput,
} from "@devproof/shared";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/auth/auth-page";
import { ImageButton } from "@/components/editor/image-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { TextField } from "@/components/ui/text-field";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";

interface PublishDialogProps {
  post: EditablePost;
  /** Sends changes to the autosave, the same as typing in the editor. */
  onChange: (changes: UpdatePostInput) => void;
  /** Saves everything now. Gives false when it failed. */
  onSave: () => Promise<boolean>;
  onPublished: (post: EditablePost) => void;
}

/** Reads "node, zod" into a list. An empty part, such as after the last comma, is left out. */
const parseTags = (text: string) =>
  tagsSchema.safeParse(
    text
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
  );

/** The excerpt, tags and cover are part of the draft, so they save even without publishing. */
export function PublishDialog({ post, onChange, onSave, onPublished }: PublishDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tagText, setTagText] = useState(post.tags.join(", "));
  const [changeNote, setChangeNote] = useState("");
  const [error, setError] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);

  const tagError = parseTags(tagText).error?.issues[0]?.message;

  function changeTags(text: string) {
    setTagText(text);
    const tags = parseTags(text);
    if (tags.success) onChange({ tags: tags.data });
  }

  async function publish(event: FormEvent) {
    event.preventDefault();
    if (tagError) {
      document.getElementById("tags")?.focus();
      return;
    }
    setIsPublishing(true);
    setError("");
    try {
      if (!(await onSave())) throw new Error("Your changes did not save. Try again.");
      const result = await api<{ post: EditablePost }>(`/posts/${post.id}/publish`, {
        method: "POST",
        body: { changeNote },
      });
      onPublished(result.post);
      setChangeNote("");
      setIsOpen(false);
      toast.success("Your post is published.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong.");
    } finally {
      setIsPublishing(false);
    }
  }

  const isLive = post.status === "PUBLISHED";

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger render={<Button />}>Publish</DialogTrigger>
      <DialogContent
        title={isLive ? "Publish your changes" : "Publish this post"}
        description="Readers see this version until you publish again."
      >
        <form onSubmit={publish} noValidate className="grid gap-5">
          <FormError>{error}</FormError>
          <Field id="excerpt" label="Excerpt" hint="One or two sentences for the post list.">
            <Textarea
              id="excerpt"
              aria-describedby="excerpt-note"
              maxLength={EXCERPT_MAX}
              defaultValue={post.excerpt}
              // The excerpt is one paragraph, so a pasted line break becomes a space.
              onChange={(event) => onChange({ excerpt: event.target.value.replace(/\s+/g, " ") })}
            />
          </Field>
          <TextField
            id="tags"
            label="Tags"
            hint="Up to 5, with commas between them. Example: node, next-js"
            error={tagError}
            autoCapitalize="none"
            value={tagText}
            onChange={(event) => changeTags(event.target.value)}
          />
          <div className="grid justify-items-start gap-2">
            <p className="font-heading text-[1rem] font-semibold">Cover image</p>
            {post.coverImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.coverImageUrl}
                alt="Your cover"
                className="aspect-video w-full rounded-sm border object-cover"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <ImageButton
                type="button"
                variant="outline"
                onUploaded={(coverImageUrl) => onChange({ coverImageUrl })}
              >
                {post.coverImageUrl ? "Change cover" : "Add cover"}
              </ImageButton>
              {post.coverImageUrl && (
                <Button variant="ghost" onClick={() => onChange({ coverImageUrl: null })}>
                  Remove cover
                </Button>
              )}
            </div>
            <p className="text-sm text-muted-foreground">JPEG, PNG or WebP, up to 5 MB.</p>
          </div>
          {post.publishedVersion !== null && (
            <TextField
              id="change-note"
              label="What changed (optional)"
              hint="Readers see this note in the version history."
              maxLength={CHANGE_NOTE_MAX}
              value={changeNote}
              onChange={(event) => setChangeNote(event.target.value)}
            />
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
            <Button type="submit" disabled={isPublishing}>
              {isPublishing ? "Publishing" : isLive ? "Publish changes" : "Publish post"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

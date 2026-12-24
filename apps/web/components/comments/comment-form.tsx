"use client";

import { COMMENT_MAX } from "@devproof/shared";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

export interface FormStart {
  text: string;
  error: string;
}

interface CommentFormProps {
  label: string;
  submitLabel: string;
  /** What the form shows first, such as the text and the error of a comment that did not send. */
  start?: FormStart;
  autoFocus?: boolean;
  onSubmit: (text: string) => void;
  onCancel?: () => void;
}

/** Empties itself after sending. To show it again with other text, give it a new key. */
export function CommentForm({
  label,
  submitLabel,
  start,
  autoFocus,
  onSubmit,
  onCancel,
}: CommentFormProps) {
  const id = useId();
  const [text, setText] = useState(start?.text ?? "");
  const [error, setError] = useState(start?.error ?? "");

  function submit(event: FormEvent) {
    event.preventDefault();
    const body = text.trim();
    if (!body) {
      setError("Write something first.");
      document.getElementById(id)?.focus();
      return;
    }
    setText("");
    setError("");
    onSubmit(body);
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-3">
      <Field id={id} label={label} hint="Plain text only." error={error || undefined}>
        <Textarea
          id={id}
          aria-describedby={`${id}-note`}
          aria-invalid={error ? true : undefined}
          maxLength={COMMENT_MAX}
          autoFocus={autoFocus}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setError("");
          }}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">{submitLabel}</Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

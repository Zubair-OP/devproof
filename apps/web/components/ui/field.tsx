import type { ReactNode } from "react";

interface FieldProps {
  /** Same value as the id of the input inside. */
  id: string;
  label: string;
  /** The input must set aria-describedby to `${id}-note` when hint or error is used. */
  hint?: string;
  error?: string;
  children: ReactNode;
}

/** A visible label above an input, with a hint or an error below it. */
export function Field({ id, label, hint, error, children }: FieldProps) {
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="font-heading text-[1rem] font-semibold">
        {label}
      </label>
      {children}
      {(error ?? hint) && (
        <p
          id={`${id}-note`}
          className={error ? "text-sm text-broken" : "text-sm text-muted-foreground"}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}

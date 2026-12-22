import type { ReactNode } from "react";

interface AuthPageProps {
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}

export function AuthPage({ title, intro, children }: AuthPageProps) {
  return (
    <>
      <h1 className="font-heading text-3xl font-bold tracking-tight">{title}</h1>
      {intro && <p className="mt-2 text-muted-foreground">{intro}</p>}
      <div className="mt-8">{children}</div>
    </>
  );
}

/** A problem with the whole form. Screen readers announce it when it appears. */
export function FormError({ children }: { children?: ReactNode }) {
  return (
    <div role="alert">
      {children && <p className="border-l-3 border-broken pl-4 text-broken">{children}</p>}
    </div>
  );
}

export const textLink = "text-primary underline underline-offset-4 hover:no-underline";

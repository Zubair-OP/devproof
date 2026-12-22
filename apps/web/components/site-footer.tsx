import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mx-auto mt-auto w-full max-w-page px-5 sm:px-8 lg:px-0">
      <div className="mt-16 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t py-6 text-sm text-muted-foreground">
        <p>Code on DevProof is tested with the latest package versions each night.</p>
        <Link
          href="/editor"
          className="flex min-h-11 items-center underline underline-offset-4 hover:text-primary"
        >
          Start writing
        </Link>
      </div>
    </footer>
  );
}

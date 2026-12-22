// Simple starting page. The real home page comes after the design is chosen in Phase 1.
export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">DevProof</h1>
      <p className="text-lg text-muted-foreground">
        Developer tutorials with code that runs in the post and gets tested every day.
      </p>
    </main>
  );
}

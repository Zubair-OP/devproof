import type { Metadata } from "next";
import { SettingsForm } from "@/components/account/settings-form";

export const metadata: Metadata = { title: "Settings", robots: { index: false } };

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const { welcome } = await searchParams;

  return (
    <div className="max-w-xl py-10 sm:py-14">
      <h1 className="font-heading text-3xl font-bold tracking-tight">
        {welcome ? "Welcome to DevProof" : "Settings"}
      </h1>
      <p className="mt-2 text-muted-foreground">
        {welcome ? "Your email is confirmed. Check your public profile." : "Your public profile."}
      </p>
      <div className="mt-8">
        <SettingsForm />
      </div>
    </div>
  );
}

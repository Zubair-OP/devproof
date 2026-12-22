"use client";

import { updateProfileSchema, type Profile } from "@devproof/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormError } from "@/components/auth/auth-page";
import { StartWriting } from "@/components/start-writing";
import { Button, buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { TextField } from "@/components/ui/text-field";
import { ApiError } from "@/lib/api";
import { useMe, useUpdateMe } from "@/lib/use-me";

export function SettingsForm() {
  const { data: me, isPending, refetch } = useMe();

  if (isPending) {
    return (
      <div role="status" className="grid gap-5">
        <span className="sr-only">Loading your profile</span>
        <Skeleton className="h-18" />
        <Skeleton className="h-18" />
        <Skeleton className="h-36" />
      </div>
    );
  }

  if (!me) {
    return (
      <EmptyState
        tone="error"
        title="Your profile did not load"
        message="The server did not answer. Your profile is safe."
        action={<Button onClick={() => refetch()}>Try again</Button>}
      />
    );
  }

  return (
    <div className="grid gap-10">
      <ProfileForm me={me} />
      {me.role === "READER" && (
        <section className="border-t-3 border-foreground pt-6">
          <h2 className="font-heading text-2xl font-bold">Write on DevProof</h2>
          <p className="mt-1 mb-4">Become an author to write and publish your own posts.</p>
          <StartWriting className={cn(buttonVariants({ variant: "outline" }))} />
        </section>
      )}
    </div>
  );
}

function ProfileForm({ me }: { me: Profile }) {
  const updateMe = useUpdateMe();
  const { register, handleSubmit, reset, setError, formState } = useForm({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { displayName: me.displayName, username: me.username, bio: me.bio ?? "" },
  });
  const { errors, isSubmitting } = formState;

  const save = handleSubmit(async (values) => {
    try {
      const { profile } = await updateMe.mutateAsync(values);
      // Show the saved values, for example the username in lowercase.
      reset({ ...profile, bio: profile.bio ?? "" });
      toast.success("Your profile is saved.");
    } catch (error) {
      const isTaken = error instanceof ApiError && error.code === "USERNAME_TAKEN";
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setError(isTaken ? "username" : "root", { message }, { shouldFocus: isTaken });
    }
  });

  return (
    <form onSubmit={save} noValidate className="grid gap-5">
      <FormError>{errors.root?.message}</FormError>
      <TextField
        id="displayName"
        label="Name"
        autoComplete="name"
        error={errors.displayName?.message}
        {...register("displayName")}
      />
      <TextField
        id="username"
        label="Username"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        hint="Letters, numbers and hyphens."
        error={errors.username?.message}
        {...register("username")}
      />
      <Field
        id="bio"
        label="Bio"
        hint="One or two sentences about you."
        error={errors.bio?.message}
      >
        <Textarea
          id="bio"
          rows={3}
          aria-describedby="bio-note"
          aria-invalid={errors.bio ? true : undefined}
          {...register("bio")}
        />
      </Field>
      <Button type="submit" disabled={isSubmitting} className="justify-self-start">
        {isSubmitting ? "Saving" : "Save profile"}
      </Button>
    </form>
  );
}

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/auth/auth-page";
import { EmailSent } from "@/components/auth/email-sent";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { authMessage } from "@/lib/auth-errors";
import { signupSchema } from "@/lib/auth-schemas";
import { createClient } from "@/lib/supabase/client";

export function SignupForm() {
  const [sentTo, setSentTo] = useState<string>();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { displayName: "", email: "", password: "" },
  });
  const { errors, isSubmitting } = formState;

  const signUp = handleSubmit(async ({ displayName, email, password }) => {
    const { error } = await createClient().auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) setError("root", { message: authMessage(error) });
    else setSentTo(email);
  });

  // Also shown when the email already has an account, so nobody can test who is a member.
  if (sentTo) {
    return (
      <EmailSent email={sentTo}>
        Open the link in it to finish. If you already have an account, log in instead.
      </EmailSent>
    );
  }

  return (
    <form onSubmit={signUp} noValidate className="grid gap-5">
      <FormError>{errors.root?.message}</FormError>
      <TextField
        id="displayName"
        label="Name"
        autoComplete="name"
        hint="Shown on your posts and comments."
        error={errors.displayName?.message}
        {...register("displayName")}
      />
      <TextField
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <TextField
        id="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        error={errors.password?.message}
        {...register("password")}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Creating account" : "Create account"}
      </Button>
    </form>
  );
}

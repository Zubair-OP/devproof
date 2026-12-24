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
    const { data, error } = await createClient().auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    // For an email that already has an account, Supabase gives no error and sends no email.
    // It returns a made-up user without identities.
    const isTaken = data.user?.identities?.length === 0;
    if (error) setError("root", { message: authMessage(error) });
    else if (isTaken) setError("root", { message: authMessage({ code: "user_already_exists" }) });
    else setSentTo(email);
  });

  if (sentTo) {
    return <EmailSent email={sentTo}>Open the link in it to finish.</EmailSent>;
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

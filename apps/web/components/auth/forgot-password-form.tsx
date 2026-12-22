"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/auth/auth-page";
import { EmailSent } from "@/components/auth/email-sent";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { authMessage } from "@/lib/auth-errors";
import { forgotPasswordSchema } from "@/lib/auth-schemas";
import { createClient } from "@/lib/supabase/client";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string>();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { errors, isSubmitting } = formState;

  const sendLink = handleSubmit(async ({ email }) => {
    const { error } = await createClient().auth.resetPasswordForEmail(email);
    if (error) setError("root", { message: authMessage(error) });
    else setSentTo(email);
  });

  if (sentTo) {
    return (
      <EmailSent email={sentTo}>
        If the address has an account, the message has a link to set a new password.
      </EmailSent>
    );
  }

  return (
    <form onSubmit={sendLink} noValidate className="grid gap-5">
      <FormError>{errors.root?.message}</FormError>
      <TextField
        id="email"
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Sending link" : "Send link"}
      </Button>
    </form>
  );
}

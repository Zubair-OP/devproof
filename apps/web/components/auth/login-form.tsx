"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormError, textLink } from "@/components/auth/auth-page";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { authMessage } from "@/lib/auth-errors";
import { loginSchema } from "@/lib/auth-schemas";
import { createClient } from "@/lib/supabase/client";

/** Why the user was sent back here, from the "error" part of the address. */
const RETURN_ERRORS = new Map<unknown, string>([
  ["link", "This link is not valid or was already used. Log in, or ask for a new link."],
  ["google", "Google login did not finish. Try again, or log in with your email."],
]);

export function LoginForm({ next, returnError }: { next: string; returnError: unknown }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string>();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting, isSubmitted } = formState;

  const logIn = handleSubmit(async (values) => {
    const { error } = await createClient().auth.signInWithPassword(values);
    setUnconfirmedEmail(error?.code === "email_not_confirmed" ? values.email : undefined);
    if (error) {
      setError("root", { message: authMessage(error) });
      return;
    }
    await queryClient.resetQueries({ queryKey: ["me"] });
    router.replace(next);
  });

  async function sendAgain(email: string) {
    const { error } = await createClient().auth.resend({ type: "signup", email });
    if (error) toast.error(authMessage(error));
    else toast.success("We sent a new link. Check your email.");
  }

  const returnMessage = isSubmitted ? undefined : RETURN_ERRORS.get(returnError);

  return (
    <form onSubmit={logIn} noValidate className="grid gap-5">
      <FormError>{errors.root?.message ?? returnMessage}</FormError>
      {unconfirmedEmail && (
        <Button type="button" variant="outline" onClick={() => sendAgain(unconfirmedEmail)}>
          Send the link again
        </Button>
      )}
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
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Logging in" : "Log in"}
      </Button>
      <p>
        <Link href="/forgot-password" className={textLink}>
          Forgot your password?
        </Link>
      </p>
    </form>
  );
}

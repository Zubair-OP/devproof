"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormError } from "@/components/auth/auth-page";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { authMessage } from "@/lib/auth-errors";
import { updatePasswordSchema } from "@/lib/auth-schemas";
import { createClient } from "@/lib/supabase/client";

export function UpdatePasswordForm() {
  const router = useRouter();
  const { register, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: { password: "" },
  });
  const { errors, isSubmitting } = formState;

  const savePassword = handleSubmit(async ({ password }) => {
    const { auth } = createClient();
    const { error } = await auth.updateUser({ password });
    if (error) {
      setError("root", { message: authMessage(error) });
      return;
    }
    // Someone who knew the old password may still be logged in on another device.
    await auth.signOut({ scope: "others" });
    toast.success("Your new password is saved.");
    router.replace("/settings");
  });

  return (
    <form onSubmit={savePassword} noValidate className="grid gap-5">
      <FormError>{errors.root?.message}</FormError>
      <TextField
        id="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        error={errors.password?.message}
        {...register("password")}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Saving password" : "Save password"}
      </Button>
    </form>
  );
}

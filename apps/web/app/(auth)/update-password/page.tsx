import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { UpdatePasswordForm } from "@/components/auth/update-password-form";

export const metadata: Metadata = { title: "Set a new password" };

export default function UpdatePasswordPage() {
  return (
    <AuthPage title="Set a new password" intro="This logs you out on your other devices.">
      <UpdatePasswordForm />
    </AuthPage>
  );
}

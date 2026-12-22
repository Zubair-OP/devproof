import type { Metadata } from "next";
import { AuthPage } from "@/components/auth/auth-page";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <AuthPage title="Reset your password" intro="We will email you a link to set a new one.">
      <ForgotPasswordForm />
    </AuthPage>
  );
}

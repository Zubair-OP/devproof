import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage, textLink } from "@/components/auth/auth-page";
import { GoogleButton } from "@/components/auth/google-button";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = { title: "Create an account" };

export default function SignupPage() {
  return (
    <AuthPage
      title="Create an account"
      intro={
        <>
          Have an account?{" "}
          <Link href="/login" className={textLink}>
            Log in
          </Link>
        </>
      }
    >
      <SignupForm />
      <GoogleButton />
    </AuthPage>
  );
}

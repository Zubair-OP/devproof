import type { Metadata } from "next";
import Link from "next/link";
import { AuthPage, textLink } from "@/components/auth/auth-page";
import { GoogleButton } from "@/components/auth/google-button";
import { LoginForm } from "@/components/auth/login-form";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  const nextPath = safeNext(next);

  return (
    <AuthPage
      title="Log in"
      intro={
        <>
          New here?{" "}
          <Link href="/signup" className={textLink}>
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={nextPath} returnError={error} />
      <GoogleButton next={nextPath} />
    </AuthPage>
  );
}

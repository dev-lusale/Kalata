import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { DemoButtons, LoginForm } from "@/components/login-form";
import { demoEnabled, getSession, homeFor } from "@/server/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const s = await getSession();
  if (s) redirect(homeFor(s.role));
  return (
    <AuthShell
      big="Hello"
      sub="Welcome Back!"
      title="Login Account"
      intro="Sign in to check your Tax Pot, save for tax and grow your business credibility."
      footer={demoEnabled() ? <DemoButtons /> : undefined}
    >
      <LoginForm />
      <Link href="/register" className="btn-link mt-2 w-full">Create New Account</Link>
    </AuthShell>
  );
}

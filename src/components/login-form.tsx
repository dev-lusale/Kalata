"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Landmark, Loader2, Lock, ShieldCheck, Store, User } from "lucide-react";
import { Alert } from "./auth-shell";

const home = (role: string) => ({ trader: "/app", zra: "/zra", lender: "/lender", admin: "/admin" })[role] ?? "/app";

export function LoginForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier, password, remember }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Sign-in failed. Please try again.");
    router.push(home(data.role));
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="identifier" className="label">Phone number or email</label>
        <div className="relative">
          <input id="identifier" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" inputMode="email" required placeholder="097 123 4567" className="field pr-12" />
          <User aria-hidden className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-graphite" />
        </div>
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <div className="relative">
          <input id="password" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required placeholder="Your password" className="field pr-12" />
          <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-graphite">
            {show ? <EyeOff className="size-5" /> : password ? <Eye className="size-5" /> : <Lock className="size-5" />}
          </button>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 text-sm">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-5 accent-ok" />
          Remember me
        </label>
        <Link href="/forgot" className="font-semibold underline underline-offset-2">Forgot Password?</Link>
      </div>
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy} className="btn-gold w-full">
        {busy && <Loader2 className="size-5 animate-spin" />} Login Account
      </button>
    </form>
  );
}

const demos = [
  { role: "trader", label: "Trader", sub: "Mwila · Soweto Market", icon: Store },
  { role: "zra", label: "ZRA officer", sub: "Compliance reports", icon: Landmark },
  { role: "lender", label: "Lender", sub: "Demo Microfinance A", icon: ShieldCheck },
  { role: "admin", label: "Platform admin", sub: "Users & settings", icon: User },
];

export function DemoButtons() {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function go(role: string) {
    setBusy(role);
    setError("");
    const res = await fetch("/api/auth/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
    const data = await res.json().catch(() => ({}));
    setBusy("");
    if (!res.ok) return setError(data.error ?? "Demo sign-in failed.");
    router.push(home(data.role));
    router.refresh();
  }
  return (
    <section aria-labelledby="demo-title" className="rounded-[1.5rem] border border-dashed border-gold-deep/50 bg-gold-soft/60 p-4">
      <h3 id="demo-title" className="text-center text-sm font-bold">Explore with demo accounts</h3>
      <p className="mt-1 text-center text-xs text-muted">Simulated data — no real money, no live ZRA or bank connection.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {demos.map((d) => (
          <button key={d.role} type="button" onClick={() => go(d.role)} disabled={!!busy} className="flex min-h-14 items-center gap-2 rounded-2xl bg-white px-3 py-2 text-left shadow-sm transition hover:ring-2 hover:ring-gold disabled:opacity-60">
            {busy === d.role ? <Loader2 className="size-5 shrink-0 animate-spin" /> : <d.icon className="size-5 shrink-0" />}
            <span className="min-w-0 leading-tight">
              <span className="block text-sm font-semibold">{d.label}</span>
              <span className="block truncate text-[0.7rem] text-muted">{d.sub}</span>
            </span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-center text-sm text-bad">{error}</p>}
    </section>
  );
}

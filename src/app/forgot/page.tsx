"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Alert, AuthShell } from "@/components/auth-shell";

export default function ForgotPage() {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState<{ demoCode?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "ok"; text: string } | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/auth/otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone, purpose: "reset" }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg({ kind: "error", text: data.error ?? "Couldn't send the code." });
    setSent({ demoCode: data.demoCode });
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/auth/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone, otp, password }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg({ kind: "error", text: data.error ?? "Couldn't reset the password." });
    setMsg({ kind: "ok", text: "Password changed. You can sign in now." });
  }

  return (
    <AuthShell big="Reset" sub="Your Password" title="Forgot Password" intro="We'll send a one-time code to your registered phone number.">
      {!sent ? (
        <form onSubmit={send} className="space-y-4">
          <div>
            <label htmlFor="phone" className="label">Phone Number</label>
            <input id="phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="097 123 4567" className="field" required />
          </div>
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <button type="submit" disabled={busy} className="btn-gold w-full">{busy && <Loader2 className="size-5 animate-spin" />} Send Code</button>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-4">
          <p className="text-sm text-muted">If this number has a Kalata account, a code has been sent.</p>
          {sent.demoCode && (
            <div className="rounded-2xl bg-info-soft px-4 py-2.5 text-xs text-info"><strong>Simulated SMS:</strong> your code is <strong className="tracking-widest">{sent.demoCode}</strong></div>
          )}
          <div>
            <label htmlFor="otp" className="label">6-digit code</label>
            <input id="otp" value={otp} onChange={(e) => setOtp(e.target.value)} inputMode="numeric" maxLength={6} autoComplete="one-time-code" className="field text-center tracking-[0.4em]" required />
          </div>
          <div>
            <label htmlFor="password" className="label">New password</label>
            <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters, with a number" className="field" required />
          </div>
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          {msg?.kind === "ok" ? (
            <Link href="/" className="btn-gold w-full">Back to Login</Link>
          ) : (
            <button type="submit" disabled={busy} className="btn-gold w-full">{busy && <Loader2 className="size-5 animate-spin" />} Change Password</button>
          )}
        </form>
      )}
      <Link href="/" className="btn-link mt-2 w-full">Back to Login</Link>
    </AuthShell>
  );
}

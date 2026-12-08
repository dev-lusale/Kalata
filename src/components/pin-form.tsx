"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";

export function PinForm({ demo }: { demo: boolean }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/trader/pin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pin, password }) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? { kind: "ok", text: "PIN saved." } : { kind: "error", text: d.error ?? "Couldn't save the PIN." });
    if (r.ok) {
      setPin("");
      setPassword("");
      router.refresh();
    }
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className={`grid gap-3 ${demo ? "" : "sm:grid-cols-2"}`}>
        <div>
          <label htmlFor="pin" className="label">New 4-digit PIN</label>
          <input id="pin" type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="field text-center tracking-[0.6em]" />
        </div>
        {!demo && (
          <div>
            <label htmlFor="pw" className="label">Your password</label>
            <input id="pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="field" />
          </div>
        )}
      </div>
      {msg && <p role={msg.kind === "error" ? "alert" : "status"} className={`rounded-2xl px-4 py-2.5 text-sm ${msg.kind === "ok" ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}>{msg.text}</p>}
      <button type="submit" disabled={busy || pin.length !== 4} className="btn-gold w-full sm:w-auto">{busy && <Loader2 className="size-4 animate-spin" />} Save PIN</button>
    </form>
  );
}

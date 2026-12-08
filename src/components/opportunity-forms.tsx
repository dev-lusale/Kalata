"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown, Loader2, Lock, Unlock } from "lucide-react";
import { kwacha } from "@/lib/format";

type L = { id: string; name: string; kind: string; description: string; min_amount: number; max_amount: number; is_demo: boolean; consented: boolean; open_app: boolean };

async function send(url: string, body: unknown, method = "POST") {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, data: await r.json().catch(() => ({})) };
}

export function LenderCard({ lender: l }: { lender: L }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [f, setF] = useState({ amount: String(l.min_amount), termMonths: "6", purpose: "" });
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function consent(grant: boolean) {
    setBusy(true);
    setMsg(null);
    const r = await send("/api/trader/consents", { lenderId: l.id, grant });
    setBusy(false);
    setConfirming(false);
    if (!r.ok) return setMsg({ kind: "error", text: r.data.error ?? "Couldn't update sharing." });
    router.refresh();
  }

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await send("/api/trader/loans", { lenderId: l.id, amount: Number(f.amount), termMonths: Number(f.termMonths), purpose: f.purpose });
    setBusy(false);
    if (!r.ok) return setMsg({ kind: "error", text: r.data.error ?? "Couldn't apply." });
    setMsg({ kind: "ok", text: "Application sent. Track it below." });
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-bold">{l.name}</p>
          <p className="text-xs font-semibold text-muted">{l.kind} · {kwacha(l.min_amount)}–{kwacha(l.max_amount)}</p>
        </div>
        <span className={`pill ${l.consented ? "bg-ok-soft text-ok" : "bg-cream text-muted"}`}>{l.consented ? <Unlock className="size-3" /> : <Lock className="size-3" />}{l.consented ? "Sharing on" : "Not sharing"}</span>
      </div>
      <p className="mt-2 text-sm text-muted">{l.description}</p>

      {confirming && !l.consented && (
        <div className="mt-3 rounded-2xl bg-gold-soft p-4 text-sm">
          <p className="font-semibold">Share your records with {l.name}?</p>
          <p className="mt-1">They will see your business profile, compliance score, transaction history and sales records. Not your password, PIN or full NRC. You can stop at any time.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => consent(true)} disabled={busy} className="btn-dark !min-h-11 flex-1">{busy && <Loader2 className="size-4 animate-spin" />} Yes, share</button>
            <button type="button" onClick={() => setConfirming(false)} className="btn-ghost !min-h-11 flex-1">Cancel</button>
          </div>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {l.consented ? (
          <button type="button" onClick={() => consent(false)} disabled={busy} className="btn-ghost !min-h-11 text-sm">Stop sharing</button>
        ) : (
          !confirming && <button type="button" onClick={() => setConfirming(true)} className="btn-ghost !min-h-11 text-sm">Share my records</button>
        )}
        {l.consented && !l.open_app && (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="btn-gold !min-h-11 text-sm">Apply <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} /></button>
        )}
        {l.open_app && <span className="pill self-center bg-gold-soft">Application in progress</span>}
      </div>

      {open && (
        <form onSubmit={apply} className="mt-4 space-y-3 rounded-2xl bg-cream/70 p-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`amt-${l.id}`} className="label">Amount (K)</label>
              <input id={`amt-${l.id}`} inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} className="field" />
            </div>
            <div>
              <label htmlFor={`term-${l.id}`} className="label">Months</label>
              <select id={`term-${l.id}`} value={f.termMonths} onChange={(e) => setF({ ...f, termMonths: e.target.value })} className="field appearance-none px-4">
                {[1, 3, 6, 9, 12, 18, 24].map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor={`purpose-${l.id}`} className="label">What is it for?</label>
            <input id={`purpose-${l.id}`} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} maxLength={200} placeholder="e.g. Buy more stock for the festive season" className="field" />
          </div>
          <button type="submit" disabled={busy} className="btn-dark w-full">{busy && <Loader2 className="size-4 animate-spin" />} Send application</button>
        </form>
      )}
      {msg && <p role={msg.kind === "error" ? "alert" : "status"} className={`mt-3 rounded-2xl px-4 py-2.5 text-sm ${msg.kind === "ok" ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}>{msg.text}</p>}
    </div>
  );
}

export function WithdrawButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (!confirm("Withdraw this application?")) return;
        setBusy(true);
        await send("/api/trader/loans", { id }, "PATCH");
        setBusy(false);
        router.refresh();
      }}
      className="mt-3 text-sm font-semibold text-bad underline underline-offset-2"
    >
      Withdraw application
    </button>
  );
}

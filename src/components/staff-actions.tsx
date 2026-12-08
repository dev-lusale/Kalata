"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Loader2, X } from "lucide-react";

async function send(url: string, body: unknown, method = "POST") {
  const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { ok: r.ok, data: await r.json().catch(() => ({})) };
}

export function ZraConfirmButtons({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  async function act(decision: "confirm" | "reject") {
    if (decision === "reject" && !confirm("Mark this payment as failed?")) return;
    setBusy(decision);
    const r = await send("/api/zra/payments", { id, decision });
    setBusy("");
    if (!r.ok) return setErr(r.data.error ?? "Failed");
    router.refresh();
  }
  return (
    <div className="flex gap-1.5">
      <button type="button" onClick={() => act("confirm")} disabled={!!busy} className="btn-dark !min-h-10 !px-3 text-xs">{busy === "confirm" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Confirm</button>
      <button type="button" onClick={() => act("reject")} disabled={!!busy} aria-label="Reject" className="btn-ghost !min-h-10 !px-3 text-xs"><X className="size-4" /></button>
      {err && <span role="alert" className="text-xs text-bad">{err}</span>}
    </div>
  );
}

export function LenderDecision({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  async function act(s: string) {
    setBusy(s);
    setErr("");
    const r = await send("/api/lender/decision", { id, status: s, note });
    setBusy("");
    if (!r.ok) return setErr(r.data.error ?? "Failed");
    router.refresh();
  }
  return (
    <div className="mt-3 space-y-2">
      <label htmlFor={`note-${id}`} className="sr-only">Note to trader</label>
      <input id={`note-${id}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Note to the trader (optional)" className="field !h-11" />
      <div className="flex flex-wrap gap-2">
        {status === "submitted" && <button type="button" onClick={() => act("under_review")} disabled={!!busy} className="btn-ghost !min-h-10 text-sm">{busy === "under_review" && <Loader2 className="size-4 animate-spin" />} Start review</button>}
        <button type="button" onClick={() => act("approved")} disabled={!!busy} className="btn-dark !min-h-10 text-sm">{busy === "approved" && <Loader2 className="size-4 animate-spin" />} Approve</button>
        <button type="button" onClick={() => act("declined")} disabled={!!busy} className="btn-ghost !min-h-10 text-sm text-bad">{busy === "declined" && <Loader2 className="size-4 animate-spin" />} Decline</button>
      </div>
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
    </div>
  );
}

export function UserControls({ id, role, status, self, lenders }: { id: string; role: string; status: string; self: boolean; lenders: { id: string; name: string }[] }) {
  const router = useRouter();
  const [r, setR] = useState(role);
  const [st, setSt] = useState(status);
  const [lenderId, setLenderId] = useState(lenders[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const dirty = r !== role || st !== status;
  if (self) return <span className="text-xs text-muted">{role} · you</span>;
  async function save() {
    setBusy(true);
    setErr("");
    const res = await send("/api/admin/users", { id, role: r, status: st, lenderId: r === "lender" ? lenderId : null }, "PATCH");
    setBusy(false);
    if (!res.ok) return setErr(res.data.error ?? "Failed");
    router.refresh();
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select aria-label="Role" value={r} onChange={(e) => setR(e.target.value)} className="h-9 rounded-full border border-line bg-white px-2 text-xs">
        {["trader", "zra", "lender", "admin"].map((x) => <option key={x}>{x}</option>)}
      </select>
      {r === "lender" && r !== role && (
        <select aria-label="Lender" value={lenderId} onChange={(e) => setLenderId(e.target.value)} className="h-9 rounded-full border border-line bg-white px-2 text-xs">
          {lenders.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      )}
      <select aria-label="Status" value={st} onChange={(e) => setSt(e.target.value)} className={`h-9 rounded-full border border-line px-2 text-xs ${st === "suspended" ? "bg-bad-soft" : "bg-white"}`}>
        <option value="active">active</option>
        <option value="suspended">suspended</option>
      </select>
      {dirty && <button type="button" onClick={save} disabled={busy} className="btn-dark !min-h-9 !px-3 text-xs">{busy ? <Loader2 className="size-3 animate-spin" /> : "Save"}</button>}
      {err && <span role="alert" className="text-xs text-bad">{err}</span>}
    </div>
  );
}

export function AdminSettings({ rate, label }: { rate: string; label: string }) {
  const router = useRouter();
  const [pct, setPct] = useState(String(Math.round(Number(rate) * 1000) / 10));
  const [text, setText] = useState(label);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await send("/api/admin/settings", { ratePercent: Number(pct), label: text }, "PATCH");
    setBusy(false);
    setMsg(r.ok ? { ok: true, t: "Saved." } : { ok: false, t: r.data.error ?? "Failed" });
    if (r.ok) router.refresh();
  }
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
      <div>
        <label htmlFor="rate" className="label">Estimate rate (%)</label>
        <input id="rate" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} className="field" />
      </div>
      <div>
        <label htmlFor="lbl" className="label">Note shown to traders</label>
        <input id="lbl" value={text} onChange={(e) => setText(e.target.value)} maxLength={200} className="field" />
      </div>
      <button className="btn-gold" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save</button>
      {msg && <p role="status" className={`text-sm sm:col-span-3 ${msg.ok ? "text-ok" : "text-bad"}`}>{msg.t}</p>}
    </form>
  );
}

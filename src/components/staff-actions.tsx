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

type AdminLender = { id: string; name: string; kind: string; min_amount: number; max_amount: number; active: boolean; is_demo: boolean };

export function AdminLenders({ lenders }: { lenders: AdminLender[] }) {
  const router = useRouter();
  const [f, setF] = useState({ name: "", kind: "Microfinance", description: "", min: "", max: "" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await send("/api/admin/lenders", { name: f.name, kind: f.kind, description: f.description, minAmount: Number(f.min), maxAmount: Number(f.max) });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, t: r.data.error ?? "Failed" });
    setMsg({ ok: true, t: "Lender added." });
    setF({ name: "", kind: "Microfinance", description: "", min: "", max: "" });
    router.refresh();
  }
  async function toggle(id: string, active: boolean) {
    await send("/api/admin/lenders", { id, active }, "PATCH");
    router.refresh();
  }
  return (
    <div className="space-y-4">
      {lenders.length > 0 && (
        <ul className="divide-y divide-line text-sm">
          {lenders.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><strong>{l.name}</strong> <span className="text-muted">· {l.kind} · K{l.min_amount.toLocaleString()}–K{l.max_amount.toLocaleString()}{l.is_demo ? " · demo" : ""}</span></span>
              <button type="button" onClick={() => toggle(l.id, !l.active)} className={`btn-ghost !min-h-9 !px-3 text-xs ${l.active ? "" : "text-bad"}`}>{l.active ? "Active — hide" : "Hidden — show"}</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="ln" className="label">Lender name</label><input id="ln" value={f.name} onChange={set("name")} maxLength={80} className="field" required /></div>
        <div>
          <label htmlFor="lk" className="label">Type</label>
          <select id="lk" value={f.kind} onChange={set("kind")} className="field appearance-none">
            {["Microfinance", "Bank", "Cooperative", "Savings group", "Other"].map((k) => <option key={k}>{k}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2"><label htmlFor="ld" className="label">What they offer traders</label><input id="ld" value={f.description} onChange={set("description")} maxLength={200} className="field" required /></div>
        <div><label htmlFor="lmin" className="label">Smallest loan (K)</label><input id="lmin" inputMode="numeric" value={f.min} onChange={set("min")} className="field" required /></div>
        <div><label htmlFor="lmax" className="label">Largest loan (K)</label><input id="lmax" inputMode="numeric" value={f.max} onChange={set("max")} className="field" required /></div>
        <div className="sm:col-span-2 flex items-center gap-3">
          <button className="btn-gold" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Add lender</button>
          {msg && <p role="status" className={`text-sm ${msg.ok ? "text-ok" : "text-bad"}`}>{msg.t}</p>}
        </div>
      </form>
    </div>
  );
}

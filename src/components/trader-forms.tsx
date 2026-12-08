"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Landmark, Loader2, Smartphone } from "lucide-react";
import { kwacha } from "@/lib/format";

async function post(url: string, body: unknown, method = "POST") {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
}

function Msg({ kind, children }: { kind: "ok" | "error"; children: React.ReactNode }) {
  return <p role={kind === "error" ? "alert" : "status"} className={`rounded-2xl px-4 py-3 text-sm ${kind === "ok" ? "bg-ok-soft text-ok" : "bg-bad-soft text-bad"}`}>{children}</p>;
}

export function SaveForm({ daily }: { daily: number }) {
  const router = useRouter();
  const presets = Array.from(new Set([daily, 5, 10, 20, 50].filter((n) => n > 0))).slice(0, 5);
  const [amount, setAmount] = useState(String(daily));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await post("/api/trader/save", { amount: Number(amount) });
    setBusy(false);
    if (!r.ok) return setError(r.data.error ?? "Saving failed.");
    setDone(r.data.reference);
    router.refresh();
  }

  if (done) {
    return (
      <div className="text-center">
        <CheckCircle2 className="mx-auto size-12 text-ok" />
        <p className="mt-2 text-lg font-bold">{kwacha(Number(amount))} saved to your Tax Pot</p>
        <p className="mt-1 text-sm text-muted">Simulated mobile money payment · Ref {done}</p>
        <div className="mt-4 flex justify-center gap-2">
          <Link href={`/app/receipt/${done}`} className="btn-ghost">View receipt</Link>
          <button type="button" onClick={() => setDone(null)} className="btn-gold">Save again</button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset>
        <legend className="label">How much do you want to save?</legend>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button key={p} type="button" onClick={() => setAmount(String(p))} aria-pressed={Number(amount) === p} className={`min-h-12 min-w-16 rounded-full border px-4 font-bold ${Number(amount) === p ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
              K{p}
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="amount" className="label">Or enter an amount</label>
        <div className="relative">
          <span className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 font-bold">K</span>
          <input id="amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} className="field pl-9 text-lg font-bold" />
        </div>
      </div>
      <p className="flex items-center gap-2 rounded-2xl bg-info-soft px-4 py-3 text-xs text-info">
        <Smartphone className="size-4 shrink-0" /> Paid by mobile money — <strong>simulated</strong> in this demo. No real money moves.
      </p>
      {error && <Msg kind="error">{error}</Msg>}
      <button type="submit" disabled={busy || !(Number(amount) >= 1)} className="btn-gold w-full text-base">
        {busy && <Loader2 className="size-5 animate-spin" />} Save {Number(amount) >= 1 ? kwacha(Number(amount)) : ""} for Tax
      </button>
    </form>
  );
}

export function PayTaxForm({ balance, estimate }: { balance: number; estimate: number }) {
  const router = useRouter();
  const now = new Date();
  const periods = [0, 1, 2].map((i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i - 1, 1));
    return { v: d.toISOString().slice(0, 7), l: d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }) };
  });
  const [period, setPeriod] = useState(periods[0].v);
  const [amount, setAmount] = useState(String(Math.min(balance, estimate || balance) || ""));
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!confirm) return setMsg({ kind: "error", text: "Tick the box to confirm the details." });
    setBusy(true);
    setMsg(null);
    const r = await post("/api/trader/pay-tax", { amount: Number(amount), period });
    setBusy(false);
    if (!r.ok) return setMsg({ kind: "error", text: r.data.error ?? "Payment failed." });
    setMsg({ kind: "ok", text: `Sent. Ref ${r.data.reference}. It counts as tax paid only once ZRA confirms it.` });
    setConfirm(false);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="period" className="label">Tax month</label>
          <select id="period" value={period} onChange={(e) => setPeriod(e.target.value)} className="field appearance-none px-4">
            {periods.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="taxAmount" className="label">Amount</label>
          <input id="taxAmount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} className="field font-bold" />
        </div>
      </div>
      <p className="text-xs text-muted">Available in Tax Pot: <strong className="text-ink">{kwacha(balance, { decimals: true })}</strong>. Check your actual amount due with ZRA — Kalata&apos;s figure is an estimate.</p>
      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-ok" />
        I confirm I want to send this amount from my Tax Pot to ZRA for the selected month.
      </label>
      {msg && <Msg kind={msg.kind}>{msg.text}</Msg>}
      <button type="submit" disabled={busy || balance < 1} className="btn-dark w-full">
        {busy ? <Loader2 className="size-5 animate-spin" /> : <Landmark className="size-5" />} Pay ZRA from Tax Pot
      </button>
      <p className="text-center text-xs text-muted">ZRA connection is <strong>simulated</strong>: payments stay “awaiting confirmation” until a ZRA officer confirms them in the demo.</p>
    </form>
  );
}

export function PotSettingsForm(p: { dailyAmount: number; monthlyTarget: number; estMonthlyTurnover: number | null; remindersEnabled: boolean; reminderTime: string }) {
  const router = useRouter();
  const [f, setF] = useState({ dailyAmount: String(p.dailyAmount), monthlyTarget: String(p.monthlyTarget), estMonthlyTurnover: p.estMonthlyTurnover == null ? "" : String(p.estMonthlyTurnover), remindersEnabled: p.remindersEnabled, reminderTime: p.reminderTime });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await post("/api/trader/pot", { ...f, dailyAmount: Number(f.dailyAmount), monthlyTarget: Number(f.monthlyTarget), estMonthlyTurnover: f.estMonthlyTurnover === "" ? null : Number(f.estMonthlyTurnover) }, "PATCH");
    setBusy(false);
    setMsg(r.ok ? { kind: "ok", text: "Saved." } : { kind: "error", text: r.data.error ?? "Couldn't save." });
    if (r.ok) router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="dailyAmount" className="label">Daily saving (K)</label>
          <input id="dailyAmount" inputMode="decimal" value={f.dailyAmount} onChange={set("dailyAmount")} className="field" />
        </div>
        <div>
          <label htmlFor="monthlyTarget" className="label">Monthly target (K)</label>
          <input id="monthlyTarget" inputMode="decimal" value={f.monthlyTarget} onChange={set("monthlyTarget")} className="field" />
        </div>
      </div>
      <div>
        <label htmlFor="turnover" className="label">My usual monthly sales (optional, K)</label>
        <input id="turnover" inputMode="decimal" value={f.estMonthlyTurnover} onChange={set("estMonthlyTurnover")} placeholder="Used for the estimate if you have no sales records" className="field" />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={f.remindersEnabled} onChange={set("remindersEnabled")} className="size-5 accent-ok" /> Daily SMS reminder
        </label>
        <label htmlFor="reminderTime" className="sr-only">Reminder time</label>
        <input id="reminderTime" type="time" value={f.reminderTime} onChange={set("reminderTime")} disabled={!f.remindersEnabled} className="field !w-36" />
      </div>
      {msg && <Msg kind={msg.kind}>{msg.text}</Msg>}
      <button type="submit" disabled={busy} className="btn-ghost w-full">{busy && <Loader2 className="size-5 animate-spin" />} Save settings</button>
    </form>
  );
}

export function SalesForm() {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [day, setDay] = useState(today);
  const [sales, setSales] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await post("/api/trader/activity", { day, sales: Number(sales) });
    setBusy(false);
    setMsg(r.ok ? { kind: "ok", text: "Sales recorded." } : { kind: "error", text: r.data.error ?? "Couldn't record." });
    if (r.ok) {
      setSales("");
      router.refresh();
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="day" className="label">Date</label>
          <input id="day" type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} className="field px-4" />
        </div>
        <div>
          <label htmlFor="sales" className="label">Total sales (K)</label>
          <input id="sales" inputMode="decimal" value={sales} onChange={(e) => setSales(e.target.value.replace(/[^\d.]/g, ""))} className="field" required />
        </div>
      </div>
      <p className="text-xs text-muted">Self-reported sales help your estimate. Sales received by mobile money are verified automatically and count more in your score.</p>
      {msg && <Msg kind={msg.kind}>{msg.text}</Msg>}
      <button type="submit" disabled={busy || sales === ""} className="btn-ghost w-full">{busy && <Loader2 className="size-5 animate-spin" />} Record sales</button>
    </form>
  );
}

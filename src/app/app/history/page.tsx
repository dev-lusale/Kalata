import type { Metadata } from "next";
import Link from "next/link";
import { TxList } from "@/components/tx-list";
import { kwacha } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { q } from "@/server/db";
import { transactions } from "@/server/trader";

export const metadata: Metadata = { title: "History" };

const FILTERS = [
  { v: "", l: "All" },
  { v: "contribution", l: "Savings" },
  { v: "tax_payment", l: "Tax payments" },
];

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ type?: string; range?: string }> }) {
  const s = await requirePage(["trader"]);
  const { type = "", range = "30" } = await searchParams;
  const t = FILTERS.some((f) => f.v === type) ? type : "";
  const days = ["1", "7", "30", "90"].includes(range) ? Number(range) : 30;
  const items = await transactions(s.sub, 200, t || undefined, days);
  const [sum] = await q<{ saved: number; paid: number; pending: number }>(
    `SELECT COALESCE(SUM(CASE WHEN type='contribution' AND status='confirmed' THEN amount END),0)::float AS saved,
            COALESCE(SUM(CASE WHEN type='tax_payment' AND status='confirmed' THEN amount END),0)::float AS paid,
            COALESCE(SUM(CASE WHEN type='tax_payment' AND status='pending' THEN amount END),0)::float AS pending
       FROM transactions WHERE user_id=$1 AND created_at > now() - ($2 || ' days')::interval`,
    [s.sub, String(days)],
  );
  const qs = (o: Record<string, string>) => `?${new URLSearchParams({ type: t, range: String(days), ...o })}`;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl">Contribution history</h1>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Period">
        {[["1", "Today"], ["7", "Week"], ["30", "Month"], ["90", "3 months"]].map(([v, l]) => (
          <Link key={v} href={qs({ range: v })} aria-current={String(days) === v ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold ${String(days) === v ? "bg-ink text-white" : "bg-white"}`}>{l}</Link>
        ))}
      </div>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <div className="card p-3"><dt className="text-xs text-muted">Saved</dt><dd className="font-bold">{kwacha(sum.saved)}</dd></div>
        <div className="card p-3"><dt className="text-xs text-muted">Tax confirmed</dt><dd className="font-bold text-ok">{kwacha(sum.paid)}</dd></div>
        <div className="card p-3"><dt className="text-xs text-muted">Awaiting ZRA</dt><dd className="font-bold text-warn">{kwacha(sum.pending)}</dd></div>
      </dl>
      <section className="card p-5">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Type">
          {FILTERS.map((f) => (
            <Link key={f.v} href={qs({ type: f.v })} aria-current={t === f.v ? "page" : undefined} className={`inline-flex min-h-10 items-center rounded-full border px-3.5 text-sm font-semibold ${t === f.v ? "border-gold bg-gold" : "border-line"}`}>{f.l}</Link>
          ))}
        </div>
        <TxList items={items} empty="Nothing in this period." />
      </section>
    </div>
  );
}

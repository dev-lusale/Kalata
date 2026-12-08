import type { Metadata } from "next";
import { Download, Info } from "lucide-react";
import { SimBadge } from "@/components/brand";
import { Bars, HBars } from "@/components/charts";
import { Kpi, StaffShell } from "@/components/staff-shell";
import { ZraConfirmButtons } from "@/components/staff-actions";
import { dateTime, kwacha, monthLabel } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { breakdown, monthlyTrend, pendingPayments, zraOverview } from "@/server/zra";

export const metadata: Metadata = { title: "ZRA dashboard" };

export default async function ZraDashboard() {
  const s = await requirePage(["zra", "admin"]);
  const [o, trend, prov, cat, pending] = await Promise.all([zraOverview(), monthlyTrend(6), breakdown("province"), breakdown("category"), pendingPayments()]);
  const complianceRate = o.active ? Math.round((o.payersMonth / o.active) * 100) : 0;

  return (
    <StaffShell area="ZRA" name={s.name} demo={!!s.demo} nav={[{ href: "#overview", label: "Overview" }, { href: "#trends", label: "Trends" }, { href: "#regions", label: "Regions" }, { href: "#categories", label: "Categories" }, { href: "#confirm", label: "Confirmations" }, { href: "#reports", label: "Reports" }]}>
      <h1 id="overview" className="text-2xl">Tax compliance overview</h1>
      <p className="mt-1 text-sm text-muted">Aggregated across all Kalata traders. Individual records are shown only where needed to confirm payments.</p>

      <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Key figures">
        <Kpi label="Registered traders" value={o.registered.toLocaleString()} note="All accounts" />
        <Kpi label="Active traders (30 days)" value={o.active.toLocaleString()} note={`${o.registered ? Math.round((o.active / o.registered) * 100) : 0}% of registered`} />
        <Kpi label="Confirmed tax revenue (year)" value={kwacha(o.revenueYtd)} note={`${kwacha(o.revenue30)} in the last 30 days`} tone="ok" />
        <Kpi label="Payments awaiting confirmation" value={kwacha(o.pendingAmt)} note={`${o.pendingN} payment(s) — not revenue yet`} tone="gold" />
        <Kpi label="Estimated obligations (30 days)" value={`≈ ${kwacha(o.estObligation30)}`} note={`${Math.round(o.rate * 1000) / 10}% of recorded sales — estimate only`} tone="cream" />
        <Kpi label="Held in traders' Tax Pots" value={kwacha(o.pots)} note="Voluntary savings — not tax revenue" tone="cream" />
        <Kpi label="Paying traders (35 days)" value={o.payersMonth.toLocaleString()} note={`${complianceRate}% of active traders`} />
        <Kpi label="Collection vs estimate" value={o.estObligation30 ? `${Math.round((o.revenue30 / o.estObligation30) * 100)}%` : "—"} note="Confirmed 30-day revenue ÷ estimate" />
      </section>
      <p className="mt-3 flex gap-2 text-xs text-muted"><Info className="mt-0.5 size-3.5 shrink-0" />Registered ≠ active. Estimated obligations and Tax Pot balances are not revenue; only payments confirmed through ZRA count as confirmed tax revenue.</p>

      <section id="trends" className="mt-8 grid scroll-mt-28 gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-base">Confirmed tax revenue by month</h2>
          <div className="mt-4"><Bars title="Confirmed revenue by month" data={trend.map((t, i) => ({ label: monthLabel(t.m), value: t.revenue, highlight: i === trend.length - 1 }))} format={(n) => kwacha(n)} height={140} /></div>
        </div>
        <div className="card p-5">
          <h2 className="text-base">Traders paying each month</h2>
          <div className="mt-4"><Bars title="Paying traders by month" data={trend.map((t) => ({ label: monthLabel(t.m), value: t.payers }))} height={140} /></div>
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        <div id="regions" className="card scroll-mt-28 p-5">
          <h2 className="text-base">Geographic distribution (by province)</h2>
          <div className="mt-4"><HBars title="Traders by province" data={prov.map((p) => ({ label: p.key, value: p.traders, sub: `${kwacha(p.revenue)} confirmed` }))} format={(n) => `${n} traders`} /></div>
        </div>
        <div id="categories" className="card scroll-mt-28 p-5">
          <h2 className="text-base">Business category analysis</h2>
          <div className="mt-4"><HBars title="Traders by category" data={cat.map((c) => ({ label: c.key, value: c.traders, sub: `${c.active} active` }))} format={(n) => `${n} traders`} /></div>
        </div>
      </section>

      <section id="confirm" className="card mt-4 scroll-mt-28 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base">Payments awaiting ZRA confirmation</h2>
          <SimBadge>Simulated ZRA integration</SimBadge>
        </div>
        <p className="mt-1 text-sm text-muted">In production these are confirmed automatically by ZRA&apos;s payment system. Here an officer confirms them to simulate that step.</p>
        {pending.length === 0 ? <p className="mt-4 text-sm text-muted">Nothing waiting.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-muted"><tr><th className="py-2 pr-3">Reference</th><th className="pr-3">Trader / business</th><th className="pr-3">Province</th><th className="pr-3">Month</th><th className="pr-3 text-right">Amount</th><th className="pr-3">Submitted</th><th /></tr></thead>
              <tbody className="divide-y divide-line">
                {pending.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-mono text-xs">{p.reference}</td>
                    <td className="pr-3">{p.trader}<span className="block text-xs text-muted">{p.business}</span></td>
                    <td className="pr-3">{p.province}</td>
                    <td className="pr-3">{p.tax_period ?? "—"}</td>
                    <td className="pr-3 text-right font-semibold tabular-nums">{kwacha(p.amount, { decimals: true })}</td>
                    <td className="pr-3 text-xs">{dateTime(p.created_at)}</td>
                    <td className="py-2"><ZraConfirmButtons id={p.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="reports" className="card mt-4 scroll-mt-28 p-5">
        <h2 className="text-base">Download reports (CSV)</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {[["monthly", "Monthly revenue & payers"], ["province", "By province"], ["category", "By business category"]].map(([t, l]) => (
            <a key={t} href={`/api/zra/report?type=${t}`} className="btn-ghost !min-h-11 text-sm"><Download className="size-4" /> {l}</a>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Reports contain aggregated figures only. Each download is recorded in the audit log.</p>
      </section>
    </StaffShell>
  );
}

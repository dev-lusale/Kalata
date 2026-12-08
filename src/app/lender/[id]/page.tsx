import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Bars, Progress, ScoreRing } from "@/components/charts";
import { LenderDecision } from "@/components/staff-actions";
import { StaffShell } from "@/components/staff-shell";
import { dateTime, kwacha, monthLabel } from "@/lib/format";
import { audit, requirePage } from "@/server/auth";
import { q } from "@/server/db";
import { hasConsent, lenderOf } from "@/server/lender";
import { computeScore } from "@/server/score";
import { monthlySavings, potSummary, profile } from "@/server/trader";

export const metadata: Metadata = { title: "Trader profile" };

export default async function LenderTraderPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requirePage(["lender"]);
  const { id } = await params;
  const lender = await lenderOf(s.sub);
  if (!lender || !/^[0-9a-f-]{36}$/i.test(id) || !(await hasConsent(lender.id, id))) notFound();
  await audit(s, "lender.view_trader", id, { lender: lender.name });

  const [p, score, pot, months, activity, apps] = await Promise.all([
    profile(id),
    computeScore(id),
    potSummary(id),
    monthlySavings(id, 6),
    q<{ m: string; sales: number; verified: number; days: number }>(
      `SELECT to_char(date_trunc('month',day),'YYYY-MM') AS m, SUM(sales)::float AS sales, COALESCE(SUM(sales) FILTER (WHERE verified),0)::float AS verified, COUNT(DISTINCT day)::int AS days
         FROM business_activity WHERE user_id=$1 AND day > now()::date - 180 GROUP BY 1 ORDER BY 1`,
      [id],
    ),
    q<{ id: string; amount: number; term_months: number; purpose: string; status: string; decision_note: string | null; created_at: string }>(
      "SELECT id, amount::float, term_months, purpose, status, decision_note, created_at::text FROM loan_applications WHERE trader_id=$1 AND lender_id=$2 ORDER BY created_at DESC",
      [id, lender.id],
    ),
  ]);
  if (!p) notFound();
  const verifiedShare = pot.turnover30 ? Math.round((pot.verifiedTurnover30 / pot.turnover30) * 100) : 0;
  const risk = [
    { good: score.score >= 60, text: `Compliance score ${score.score}/100 (${score.band})` },
    { good: verifiedShare >= 50, text: `${verifiedShare}% of last-30-day sales verified by mobile money` },
    { good: (score.factors.find((f) => f.key === "tax")?.points ?? 0) >= 15, text: score.factors.find((f) => f.key === "tax")?.detail ?? "" },
    { good: pot.streak >= 7, text: `Current saving streak: ${pot.streak} days` },
    { good: activity.length >= 3, text: `${activity.length} month(s) of recorded sales in the last 6 months` },
  ];

  return (
    <StaffShell area={lender.name} name={s.name} demo={!!s.demo} nav={[{ href: "/lender", label: "← All traders" }]}>
      <Link href="/lender" className="inline-flex items-center gap-1 text-sm font-semibold"><ArrowLeft className="size-4" /> Back</Link>
      <div className="mt-3 grid gap-4 lg:grid-cols-[1fr_20rem]">
        <section className="card p-5">
          <h1 className="text-2xl">{p.first_name} {p.last_name}</h1>
          <p className="text-sm text-muted">{p.business_name} · {p.category} · {p.location}, {p.province}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-muted">Phone verified</dt><dd className="font-semibold">{p.phone_verified ? "Yes" : "No"}</dd></div>
            <div><dt className="text-xs text-muted">NRC</dt><dd className="font-semibold">{p.nrc_masked ?? "—"}</dd></div>
            <div><dt className="text-xs text-muted">Sales (30 days)</dt><dd className="font-semibold">{kwacha(pot.turnover30)}</dd></div>
            <div><dt className="text-xs text-muted">Tax confirmed (year)</dt><dd className="font-semibold">{kwacha(pot.confirmedTaxThisYear)}</dd></div>
          </dl>
        </section>
        <section className="card flex items-center gap-4 p-5">
          <ScoreRing score={score.score} size={110} />
          <div><p className="font-bold">{score.band}</p><p className="text-xs text-muted">Kalata compliance score. Not a credit decision.</p></div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-base">Score breakdown</h2>
          <ul className="mt-3 space-y-3">
            {score.factors.map((f) => (
              <li key={f.key}>
                <div className="flex justify-between text-sm"><span>{f.label}</span><span className="tabular-nums"><strong>{f.points}</strong>/{f.weight}</span></div>
                <div className="mt-1"><Progress value={f.points} max={f.weight} label={f.label} tone="ink" /></div>
                <p className="mt-0.5 text-xs text-muted">{f.detail}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="text-base">Risk assessment indicators</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {risk.map((r) => (
              <li key={r.text} className="flex gap-2">{r.good ? <CheckCircle2 className="size-5 shrink-0 text-ok" /> : <AlertTriangle className="size-5 shrink-0 text-warn" />}<span>{r.text}</span></li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Indicators summarise Kalata records only. Apply your own credit policy.</p>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="text-base">Business activity — monthly sales</h2>
          <div className="mt-4"><Bars title="Monthly sales" data={activity.map((a) => ({ label: monthLabel(a.m), value: a.sales }))} format={(n) => kwacha(n)} height={110} /></div>
          <ul className="mt-3 space-y-1 text-xs text-muted">
            {activity.slice(-3).map((a) => <li key={a.m}>{monthLabel(a.m)}: {kwacha(a.sales)} over {a.days} trading days · {kwacha(a.verified)} verified</li>)}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="text-base">Verified transaction records</h2>
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-xs text-muted"><tr><th className="py-1.5">Month</th><th className="text-right">Saved (Tax Pot)</th><th className="text-right">Tax confirmed</th></tr></thead>
            <tbody className="divide-y divide-line">
              {months.map((m) => <tr key={m.m}><td className="py-2">{monthLabel(m.m)}</td><td className="text-right tabular-nums">{kwacha(m.saved)}</td><td className="text-right tabular-nums">{kwacha(m.tax)}</td></tr>)}
            </tbody>
          </table>
        </section>
      </div>

      <section id="applications" className="card mt-4 scroll-mt-28 p-5">
        <h2 className="text-base">Loan applications to {lender.name}</h2>
        {apps.length === 0 ? <p className="mt-2 text-sm text-muted">None.</p> : (
          <ul className="mt-3 space-y-3">
            {apps.map((a) => (
              <li key={a.id} className="rounded-2xl border border-line p-4">
                <p className="font-semibold">{kwacha(a.amount)} · {a.term_months} months <span className="pill ml-2 bg-cream">{a.status.replace("_", " ")}</span></p>
                <p className="text-sm text-muted">{dateTime(a.created_at)} · “{a.purpose}”</p>
                {a.decision_note && <p className="mt-1 text-sm">Note: {a.decision_note}</p>}
                {["submitted", "under_review"].includes(a.status) && <LenderDecision id={a.id} status={a.status} />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </StaffShell>
  );
}

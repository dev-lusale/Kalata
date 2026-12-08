import type { Metadata } from "next";
import { Info, ShieldCheck } from "lucide-react";
import { SimBadge } from "@/components/brand";
import { ScoreRing } from "@/components/charts";
import { LenderCard, WithdrawButton } from "@/components/opportunity-forms";
import { dateTime, kwacha } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { q } from "@/server/db";
import { computeScore } from "@/server/score";
import { potSummary } from "@/server/trader";

export const metadata: Metadata = { title: "Financial opportunities" };

const STATUS: Record<string, string> = { submitted: "Submitted", under_review: "Under review", approved: "Approved by lender", declined: "Declined", withdrawn: "Withdrawn" };

export default async function OpportunitiesPage() {
  const s = await requirePage(["trader"]);
  const [score, pot, lenders, apps] = await Promise.all([
    computeScore(s.sub),
    potSummary(s.sub),
    q<{ id: string; name: string; kind: string; description: string; min_amount: number; max_amount: number; is_demo: boolean; consented: boolean; open_app: boolean }>(
      `SELECT l.id, l.name, l.kind, l.description, l.min_amount::float, l.max_amount::float, l.is_demo,
              EXISTS(SELECT 1 FROM consents c WHERE c.lender_id=l.id AND c.trader_id=$1 AND c.revoked_at IS NULL) AS consented,
              EXISTS(SELECT 1 FROM loan_applications a WHERE a.lender_id=l.id AND a.trader_id=$1 AND a.status IN ('submitted','under_review')) AS open_app
         FROM lenders l WHERE l.active ORDER BY l.name`,
      [s.sub],
    ),
    q<{ id: string; lender: string; amount: number; term_months: number; purpose: string; status: string; decision_note: string | null; created_at: string; updated_at: string }>(
      `SELECT a.id, l.name AS lender, a.amount::float, a.term_months, a.purpose, a.status, a.decision_note, a.created_at::text, a.updated_at::text
         FROM loan_applications a JOIN lenders l ON l.id=a.lender_id WHERE a.trader_id=$1 ORDER BY a.created_at DESC`,
      [s.sub],
    ),
  ]);
  const indicators = [
    { ok: score.score >= 60, text: `Compliance score ${score.score}/100 (${score.band})` },
    { ok: (score.factors.find((f) => f.key === "activity")?.points ?? 0) >= 12, text: "Regular verified sales in the last 30 days" },
    { ok: (score.factors.find((f) => f.key === "tax")?.points ?? 0) >= 10, text: "Recent ZRA-confirmed tax payments" },
    { ok: pot.streak >= 7, text: `Saving streak of ${pot.streak} day(s)` },
  ];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl">Financial opportunities</h1>
        <p className="text-sm text-muted">Use your Kalata record to apply to lenders — only when you choose to share it.</p>
      </header>

      <section className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
        <ScoreRing score={score.score} size={110} />
        <div className="flex-1">
          <h2 className="text-base">Eligibility indicators</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {indicators.map((i) => (
              <li key={i.text} className="flex items-start gap-2"><span aria-hidden className={`mt-1.5 size-2.5 shrink-0 rounded-full ${i.ok ? "bg-ok" : "bg-line"}`} /><span>{i.text}<span className="sr-only">{i.ok ? " — met" : " — not yet"}</span></span></li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Indicators only. They do not guarantee a loan — each lender makes its own decision.</p>
        </div>
      </section>

      <section aria-labelledby="lenders">
        <div className="flex items-center gap-2">
          <h2 id="lenders" className="text-lg">Participating lenders</h2>
          {lenders.some((l) => l.is_demo) && <SimBadge>Demo lenders</SimBadge>}
        </div>
        <p className="mt-1 text-sm text-muted">Share your Kalata record with a lender only if you want to apply. You can stop sharing at any time.</p>
        {lenders.length === 0 && <p className="card mt-3 p-5 text-sm text-muted">No lenders have joined Kalata yet. When a lender joins, you&apos;ll be able to share your record and apply here.</p>}
        <ul className="mt-3 space-y-3">
          {lenders.map((l) => <li key={l.id}><LenderCard lender={l} /></li>)}
        </ul>
      </section>

      <section className="card p-5" aria-labelledby="apps">
        <h2 id="apps" className="text-base">My applications</h2>
        {apps.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No applications yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {apps.map((a) => (
              <li key={a.id} className="rounded-2xl border border-line p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{kwacha(a.amount)} · {a.term_months} months</p>
                    <p className="text-sm text-muted">{a.lender} · {dateTime(a.created_at)}</p>
                  </div>
                  <span className={`pill ${a.status === "approved" ? "bg-ok-soft text-ok" : a.status === "declined" ? "bg-bad-soft text-bad" : a.status === "withdrawn" ? "bg-cream text-muted" : "bg-gold-soft text-ink"}`}>{STATUS[a.status]}</span>
                </div>
                <p className="mt-2 text-sm">“{a.purpose}”</p>
                {a.decision_note && <p className="mt-2 rounded-xl bg-cream p-2.5 text-sm"><strong>Lender note:</strong> {a.decision_note}</p>}
                {["submitted", "under_review"].includes(a.status) && <WithdrawButton id={a.id} />}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="flex gap-2 px-1 text-xs text-muted"><ShieldCheck className="mt-0.5 size-3.5 shrink-0" /> You can stop sharing with a lender at any time. Lenders only see your records while sharing is on.</p>
      <p className="flex gap-2 px-1 text-xs text-muted"><Info className="mt-0.5 size-3.5 shrink-0" /> Kalata does not lend money and does not decide on loans.</p>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ShieldCheck } from "lucide-react";
import { SimBadge } from "@/components/brand";
import { Kpi, StaffShell } from "@/components/staff-shell";
import { dateTime, kwacha } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { q } from "@/server/db";
import { consentedTraders, lenderOf } from "@/server/lender";
import { computeScore } from "@/server/score";

export const metadata: Metadata = { title: "Lender dashboard" };

const STATUS: Record<string, string> = { submitted: "New", under_review: "Under review", approved: "Approved", declined: "Declined", withdrawn: "Withdrawn" };

export default async function LenderDashboard() {
  const s = await requirePage(["lender"]);
  const lender = await lenderOf(s.sub);
  if (!lender) return <StaffShell area="Lender" name={s.name} demo={!!s.demo} nav={[]}><p>Your account isn&apos;t linked to a lender yet. Ask a platform admin.</p></StaffShell>;
  const traders = await consentedTraders(lender.id);
  const scores = await Promise.all(traders.map((t) => computeScore(t.id)));
  const apps = await q<{ id: string; trader_id: string; name: string; amount: number; term_months: number; status: string; created_at: string }>(
    `SELECT a.id, a.trader_id, u.first_name||' '||u.last_name AS name, a.amount::float, a.term_months, a.status, a.created_at::text
       FROM loan_applications a JOIN users u ON u.id=a.trader_id
      WHERE a.lender_id=$1 AND EXISTS (SELECT 1 FROM consents c WHERE c.lender_id=$1 AND c.trader_id=a.trader_id AND c.revoked_at IS NULL)
      ORDER BY (a.status IN ('submitted','under_review')) DESC, a.created_at DESC LIMIT 50`,
    [lender.id],
  );
  const open = apps.filter((a) => ["submitted", "under_review"].includes(a.status));
  const avg = scores.length ? Math.round(scores.reduce((t, x) => t + x.score, 0) / scores.length) : 0;

  return (
    <StaffShell area={lender.name} name={s.name} demo={!!s.demo} nav={[{ href: "#applications", label: "Applications" }, { href: "#traders", label: "Consented traders" }]}>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl">Lender dashboard</h1>
        {lender.is_demo && <SimBadge>Fictional demo lender</SimBadge>}
      </div>
      <p className="mt-1 flex items-center gap-2 text-sm text-muted"><ShieldCheck className="size-4" /> You only see traders who have chosen to share their records with {lender.name}. Access ends when they stop sharing.</p>

      <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Traders sharing records" value={String(traders.length)} />
        <Kpi label="Open applications" value={String(open.length)} tone="gold" />
        <Kpi label="Amount requested (open)" value={kwacha(open.reduce((t, a) => t + a.amount, 0))} />
        <Kpi label="Average compliance score" value={`${avg}/100`} tone="cream" />
      </section>

      <section id="applications" className="card mt-6 scroll-mt-28 p-5">
        <h2 className="text-base">Loan applications</h2>
        {apps.length === 0 ? <p className="mt-3 text-sm text-muted">No applications.</p> : (
          <ul className="mt-3 divide-y divide-line">
            {apps.map((a) => (
              <li key={a.id}>
                <Link href={`/lender/${a.trader_id}#applications`} className="flex min-h-14 items-center gap-3 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{a.name}</span>
                    <span className="block text-xs text-muted">{kwacha(a.amount)} · {a.term_months} months · {dateTime(a.created_at)}</span>
                  </span>
                  <span className={`pill ${a.status === "approved" ? "bg-ok-soft text-ok" : a.status === "declined" ? "bg-bad-soft text-bad" : a.status === "withdrawn" ? "bg-cream text-muted" : "bg-gold-soft"}`}>{STATUS[a.status]}</span>
                  <ChevronRight className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="traders" className="card mt-4 scroll-mt-28 p-5">
        <h2 className="text-base">Consented trader profiles</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="text-xs text-muted"><tr><th className="py-2 pr-3">Trader</th><th className="pr-3">Business</th><th className="pr-3">Province</th><th className="pr-3">Score</th><th className="pr-3">Sharing since</th><th /></tr></thead>
            <tbody className="divide-y divide-line">
              {traders.map((t, i) => (
                <tr key={t.id}>
                  <td className="py-2.5 pr-3 font-semibold">{t.name}</td>
                  <td className="pr-3">{t.business}<span className="block text-xs text-muted">{t.category}</span></td>
                  <td className="pr-3">{t.province}</td>
                  <td className="pr-3"><strong>{scores[i].score}</strong> <span className="text-xs text-muted">{scores[i].band}</span></td>
                  <td className="pr-3 text-xs">{dateTime(t.granted_at)}</td>
                  <td><Link href={`/lender/${t.id}`} className="btn-ghost !min-h-10 !px-4 text-sm">View</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </StaffShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Flame, Info, PiggyBank, Store, TrendingUp, Wallet } from "lucide-react";
import { Bars, Progress, ScoreRing } from "@/components/charts";
import { TxList } from "@/components/tx-list";
import { kwacha, shortDate } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { q } from "@/server/db";
import { computeScore } from "@/server/score";
import { dailySavings, potSummary, profile, transactions } from "@/server/trader";

export const metadata: Metadata = { title: "Home" };

export default async function TraderHome({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const s = await requirePage(["trader"]);
  const [{ welcome }, p, pot, score, recent, days, sales, loans] = await Promise.all([
    searchParams,
    profile(s.sub),
    potSummary(s.sub),
    computeScore(s.sub),
    transactions(s.sub, 5),
    dailySavings(s.sub, 14),
    q<{ d: string; sales: number; verified: boolean }>(
      `SELECT to_char(g::date,'YYYY-MM-DD') AS d,
              COALESCE((SELECT SUM(sales) FROM business_activity a WHERE a.user_id=$1 AND a.day=g::date),0)::float AS sales,
              COALESCE((SELECT bool_or(verified) FROM business_activity a WHERE a.user_id=$1 AND a.day=g::date), false) AS verified
         FROM generate_series(now()::date - 13, now()::date, interval '1 day') g ORDER BY g`,
      [s.sub],
    ),
    q<{ n: number }>("SELECT COUNT(*)::int AS n FROM loan_applications WHERE trader_id=$1 AND status IN ('submitted','under_review')", [s.sub]),
  ]);
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Lusaka" }));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const savedToday = pot.savedToday > 0;

  return (
    <div className="space-y-5">
      {welcome && (
        <div role="status" className="rounded-2xl bg-ok-soft px-4 py-3 text-sm text-ok">
          <strong>Welcome to Kalata!</strong> Your account is ready. Start by saving a small amount for tax today.
        </div>
      )}
      <section>
        <p className="text-sm text-muted">{greeting},</p>
        <h1 className="text-2xl">{p?.first_name} 👋</h1>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted"><Store className="size-4" /> {p?.business_name} · {p?.location}</p>
      </section>

      {/* Tax Pot hero */}
      <section aria-labelledby="pot-title" className="relative overflow-hidden rounded-[1.75rem] bg-gold p-5 shadow-[0_18px_40px_-22px_rgba(233,162,26,1)]">
        <div aria-hidden className="absolute -right-10 -top-10 size-40 rounded-full bg-white/20" />
        <p id="pot-title" className="flex items-center gap-2 text-sm font-semibold"><PiggyBank className="size-4" /> Your Tax Pot</p>
        <p className="mt-1 text-4xl font-extrabold tracking-tight">{kwacha(pot.balance, { decimals: true })}</p>
        <p className="mt-1 text-sm">Voluntary savings set aside for tax{pot.pendingTax > 0 ? ` · ${kwacha(pot.pendingTax)} sent to ZRA, awaiting confirmation` : ""}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Link href="/app/save#save" className="btn-dark">Save for Tax <ArrowRight className="size-4" /></Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-2 text-sm font-semibold">
            <Flame className="size-4 text-bad" /> {pot.streak}-day saving streak
          </span>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="card p-5" aria-labelledby="today-title">
          <h2 id="today-title" className="text-base">Today&apos;s contribution</h2>
          <p className="mt-2 text-3xl font-bold">{kwacha(pot.savedToday)}<span className="text-base font-medium text-muted"> / {kwacha(pot.dailyAmount)}</span></p>
          <div className="mt-3"><Progress value={pot.savedToday} max={pot.dailyAmount} label="Today's saving goal" tone={savedToday ? "ok" : "gold"} /></div>
          <p className="mt-2 text-sm text-muted">{savedToday ? "Done for today — well done!" : `Save ${kwacha(pot.dailyAmount)} today to keep your streak.`}</p>
        </section>
        <Link href="/app/score" className="card flex items-center gap-4 p-5 transition hover:ring-2 hover:ring-gold">
          <ScoreRing score={score.score} size={96} />
          <span>
            <span className="block text-base font-bold">Compliance score</span>
            <span className="mt-0.5 block text-sm text-muted">{score.band} · see what affects it</span>
            <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold">Details <ArrowRight className="size-4" /></span>
          </span>
        </Link>
      </div>

      <section className="card p-5" aria-labelledby="month-title">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="month-title" className="text-base">This month&apos;s savings</h2>
          <span className="text-sm text-muted">{kwacha(pot.savedThisMonth)} of {kwacha(pot.monthlyTarget)}</span>
        </div>
        <div className="mt-3"><Progress value={pot.savedThisMonth} max={pot.monthlyTarget} label="Monthly savings target" /></div>
        <div className="mt-5"><Bars title="Savings, last 14 days" data={days.map((d, i) => ({ label: i % 2 ? "" : shortDate(d.d).split(" ")[0], value: d.amount, highlight: i === days.length - 1 }))} format={(n) => kwacha(n)} height={90} /></div>
        <p className="mt-1 text-xs text-muted">Daily savings, last 14 days</p>
      </section>

      {/* Clear separation: savings vs estimate vs confirmed tax */}
      <section className="card p-5" aria-labelledby="tax-title">
        <h2 id="tax-title" className="text-base">Tax at a glance</h2>
        <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-2xl bg-gold-soft p-3">
            <dt className="text-xs font-semibold text-graphite">Saved in Tax Pot</dt>
            <dd className="mt-1 text-xl font-bold">{kwacha(pot.balance)}</dd>
            <dd className="text-xs text-muted">Your voluntary savings</dd>
          </div>
          <div className="rounded-2xl bg-cream p-3">
            <dt className="text-xs font-semibold text-graphite">Estimated monthly tax</dt>
            <dd className="mt-1 text-xl font-bold">{pot.estBasis === "none" ? "—" : `≈ ${kwacha(pot.estMonthlyTax)}`}</dd>
            <dd className="text-xs text-muted">{pot.estBasis === "records" ? "From your recorded sales" : pot.estBasis === "own_estimate" ? "From your own sales estimate" : "Add sales to see an estimate"}</dd>
          </div>
          <div className="rounded-2xl bg-ok-soft p-3">
            <dt className="text-xs font-semibold text-graphite">Tax paid, confirmed</dt>
            <dd className="mt-1 text-xl font-bold">{kwacha(pot.confirmedTaxThisYear)}</dd>
            <dd className="text-xs text-muted">This year, confirmed by ZRA</dd>
          </div>
        </dl>
        <p className="mt-3 flex gap-2 text-xs text-muted"><Info className="mt-0.5 size-3.5 shrink-0" /> {pot.estLabel} Savings are not tax payments until you pay ZRA and the payment is confirmed.</p>
      </section>

      <section className="card p-5" aria-labelledby="biz-title">
        <div className="flex items-baseline justify-between">
          <h2 id="biz-title" className="text-base">Business activity</h2>
          <Link href="/app/save#sales" className="text-sm font-semibold underline underline-offset-2">Record sales</Link>
        </div>
        <p className="mt-1 text-sm text-muted">Sales in the last 30 days: <strong className="text-ink">{kwacha(pot.turnover30)}</strong> ({kwacha(pot.verifiedTurnover30)} verified)</p>
        <div className="mt-4"><Bars title="Sales, last 14 days" data={sales.map((d, i) => ({ label: i % 2 ? "" : shortDate(d.d).split(" ")[0], value: d.sales, highlight: d.verified }))} format={(n) => kwacha(n)} height={80} /></div>
        <p className="mt-1 flex items-center gap-3 text-xs text-muted"><span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-ink" /> verified</span><span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-gold" /> self-reported</span></p>
      </section>

      <section className="card p-5" aria-labelledby="recent-title">
        <div className="flex items-baseline justify-between">
          <h2 id="recent-title" className="text-base">Recent transactions</h2>
          <Link href="/app/history" className="text-sm font-semibold underline underline-offset-2">See all</Link>
        </div>
        <TxList items={recent} />
      </section>

      <Link href="/app/opportunities" className="card flex items-center gap-4 p-5 transition hover:ring-2 hover:ring-gold">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gold-soft"><Wallet className="size-6" /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">Financial opportunities</span>
          <span className="block text-sm text-muted">{loans[0]?.n ? `${loans[0].n} application(s) in progress` : "See lenders and share your records when you choose"}</span>
        </span>
        <TrendingUp className="size-5 shrink-0" />
      </Link>
    </div>
  );
}

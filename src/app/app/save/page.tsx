import type { Metadata } from "next";
import { Info } from "lucide-react";
import { Bars } from "@/components/charts";
import { PayTaxForm, PotSettingsForm, SalesForm, SaveForm } from "@/components/trader-forms";
import { kwacha, monthLabel } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { monthlySavings, potSummary } from "@/server/trader";

export const metadata: Metadata = { title: "Tax Pot" };

export default async function TaxPotPage() {
  const s = await requirePage(["trader"]);
  const [pot, months] = await Promise.all([potSummary(s.sub), monthlySavings(s.sub, 6)]);
  const target = pot.estMonthlyTax || pot.monthlyTarget;
  const pct = target ? Math.min(100, Math.round((pot.savedThisMonth / target) * 100)) : 0;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl">Kalata Tax Pot</h1>
        <p className="text-sm text-muted">Pay little by little, instead of one big amount at month end.</p>
      </header>

      <section className="rounded-[1.75rem] bg-ink p-5 text-white">
        <p className="text-sm text-white/70">Tax Pot balance</p>
        <p className="mt-1 text-4xl font-extrabold">{kwacha(pot.balance, { decimals: true })}</p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-2xl bg-white/10 p-2.5"><p className="text-white/60">This month</p><p className="font-bold">{kwacha(pot.savedThisMonth)}</p></div>
          <div className="rounded-2xl bg-white/10 p-2.5"><p className="text-white/60">Est. tax / month</p><p className="font-bold">{pot.estBasis === "none" ? "—" : `≈ ${kwacha(pot.estMonthlyTax)}`}</p></div>
          <div className="rounded-2xl bg-white/10 p-2.5"><p className="text-white/60">Progress</p><p className="font-bold">{pct}%</p></div>
        </div>
      </section>

      <section id="save" className="card scroll-mt-24 p-5" aria-labelledby="save-title">
        <h2 id="save-title" className="text-lg">Save for Tax</h2>
        <p className="mb-4 text-sm text-muted">Your daily goal is {kwacha(pot.dailyAmount)}.</p>
        <SaveForm daily={pot.dailyAmount} />
      </section>

      <section className="card p-5" aria-labelledby="hist-title">
        <h2 id="hist-title" className="text-base">Savings vs. confirmed tax, last 6 months</h2>
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div>
            <p className="mb-2 text-xs font-semibold text-muted">Saved</p>
            <Bars title="Saved per month" data={months.map((m) => ({ label: monthLabel(m.m).split(" ")[0], value: m.saved }))} format={(n) => kwacha(n)} height={80} />
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold text-muted">Tax paid (confirmed)</p>
            <Bars title="Confirmed tax per month" data={months.map((m) => ({ label: monthLabel(m.m).split(" ")[0], value: m.tax, highlight: true }))} format={(n) => kwacha(n)} height={80} />
          </div>
        </div>
      </section>

      <section className="card p-5" aria-labelledby="pay-title">
        <h2 id="pay-title" className="text-lg">Pay tax to ZRA</h2>
        <p className="mb-4 text-sm text-muted">Use your Tax Pot to pay your monthly tax.</p>
        <PayTaxForm balance={pot.balance} estimate={pot.estMonthlyTax} />
      </section>

      <section id="sales" className="card scroll-mt-24 p-5" aria-labelledby="sales-title">
        <h2 id="sales-title" className="text-lg">Record today&apos;s sales</h2>
        <p className="mb-4 text-sm text-muted">Helps Kalata estimate your tax and shows your business activity.</p>
        <SalesForm />
      </section>

      <section className="card p-5" aria-labelledby="settings-title">
        <h2 id="settings-title" className="text-lg">Tax Pot settings</h2>
        <p className="mb-4 text-sm text-muted">Change your daily amount and reminders any time.</p>
        <PotSettingsForm dailyAmount={pot.dailyAmount} monthlyTarget={pot.monthlyTarget} estMonthlyTurnover={pot.estMonthlyTurnover} remindersEnabled={pot.remindersEnabled} reminderTime={pot.reminderTime} />
      </section>

      <p className="flex gap-2 px-1 text-xs text-muted">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Estimate uses {Math.round(pot.estRate * 1000) / 10}% of sales (platform setting). {pot.estLabel} Turnover tax applies only to eligible, registered businesses.
      </p>
    </div>
  );
}

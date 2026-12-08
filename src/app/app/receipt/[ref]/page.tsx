import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Logo, SimBadge } from "@/components/brand";
import { PrintButton } from "@/components/print-button";
import { dateTime, kwacha, statusLabel, txLabel } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { q1 } from "@/server/db";
import type { Tx } from "@/server/trader";

export const metadata: Metadata = { title: "Receipt" };

export default async function ReceiptPage({ params }: { params: Promise<{ ref: string }> }) {
  const s = await requirePage(["trader"]);
  const { ref } = await params;
  const t = await q1<Tx & { first_name: string; last_name: string; phone: string; business: string }>(
    `SELECT t.id, t.type, t.amount::float AS amount, t.channel, t.provider, t.status, t.reference, t.external_ref, t.tax_period, t.is_simulated,
            t.created_at::text, t.confirmed_at::text, u.first_name, u.last_name, u.phone, b.name AS business
       FROM transactions t JOIN users u ON u.id=t.user_id LEFT JOIN businesses b ON b.user_id=u.id
      WHERE t.reference=$1 AND t.user_id=$2`,
    [ref, s.sub],
  );
  if (!t) notFound();
  const Icon = t.status === "confirmed" ? CheckCircle2 : t.status === "pending" ? Clock : XCircle;
  const rows: [string, string][] = [
    ["Type", txLabel[t.type]],
    ["Amount", kwacha(t.amount, { decimals: true })],
    ["Status", statusLabel[t.status]],
    ["Date", dateTime(t.created_at)],
    ...(t.confirmed_at ? ([["Confirmed", dateTime(t.confirmed_at)]] as [string, string][]) : []),
    ...(t.tax_period ? ([["Tax month", t.tax_period]] as [string, string][]) : []),
    ["Channel", t.channel === "ussd" ? "USSD" : "Kalata app"],
    ["Paid via", t.provider === "zra_sim" ? "ZRA payment (simulated)" : "Mobile money (simulated)"],
    ["Reference", t.reference],
    ...(t.external_ref ? ([["Provider ref", t.external_ref]] as [string, string][]) : []),
    ["Trader", `${t.first_name} ${t.last_name} · ${t.business ?? ""}`],
    ["Phone", `${t.phone.slice(0, 7)}•••${t.phone.slice(-2)}`],
  ];
  return (
    <div className="mx-auto max-w-md space-y-4">
      <article className="card overflow-hidden">
        <div className="bg-gold px-6 py-5 text-center">
          <Logo className="justify-center" />
          <p className="mt-2 text-sm font-semibold">Transaction receipt</p>
        </div>
        <div className="px-6 py-5">
          <div className="text-center">
            <Icon className={`mx-auto size-10 ${t.status === "confirmed" ? "text-ok" : t.status === "pending" ? "text-warn" : "text-bad"}`} />
            <p className="mt-2 text-3xl font-extrabold">{kwacha(t.amount, { decimals: true })}</p>
            {t.is_simulated && <p className="mt-2"><SimBadge>Simulated transaction — demo only</SimBadge></p>}
          </div>
          <dl className="mt-5 divide-y divide-line text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>
            ))}
          </dl>
          {t.type === "contribution" && <p className="mt-4 rounded-2xl bg-cream p-3 text-xs text-muted">This is a voluntary saving into your Tax Pot. It is not a tax payment.</p>}
          {t.type === "tax_payment" && t.status === "pending" && <p className="mt-4 rounded-2xl bg-gold-soft p-3 text-xs">Awaiting confirmation from ZRA. It is not counted as tax paid until confirmed.</p>}
        </div>
      </article>
      <div className="flex gap-2">
        <Link href="/app/history" className="btn-ghost flex-1">Back</Link>
        <PrintButton />
      </div>
    </div>
  );
}

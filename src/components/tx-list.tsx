import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Landmark, Smartphone } from "lucide-react";
import { dateTime, kwacha, statusLabel, txLabel } from "@/lib/format";
import type { Tx } from "@/server/trader";

export function TxList({ items, empty = "No transactions yet." }: { items: Tx[]; empty?: string }) {
  if (!items.length) return <p className="mt-4 text-sm text-muted">{empty}</p>;
  return (
    <ul className="mt-3 divide-y divide-line">
      {items.map((t) => {
        const Icon = t.type === "tax_payment" ? Landmark : t.type === "withdrawal" ? ArrowUpRight : ArrowDownLeft;
        const tone = t.status === "confirmed" ? "text-ok" : t.status === "pending" ? "text-warn" : "text-bad";
        return (
          <li key={t.id}>
            <Link href={`/app/receipt/${t.reference}`} className="flex min-h-16 items-center gap-3 py-2.5">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${t.type === "tax_payment" ? "bg-ok-soft" : "bg-gold-soft"}`}><Icon className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{txLabel[t.type]}{t.tax_period ? ` · ${t.tax_period}` : ""}</span>
                <span className="flex items-center gap-1 text-xs text-muted">
                  {t.channel === "ussd" && <Smartphone className="size-3" />}{dateTime(t.created_at)}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold tabular-nums">{t.type === "contribution" ? "+" : "−"}{kwacha(t.amount, { decimals: true })}</span>
                <span className={`block text-xs font-semibold ${tone}`}>{statusLabel[t.status]}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

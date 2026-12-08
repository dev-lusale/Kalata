import type { Metadata } from "next";
import Link from "next/link";
import { Smartphone } from "lucide-react";
import { PinForm } from "@/components/pin-form";
import { LogoutButton } from "@/components/trader-nav";
import { dateTime } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { q } from "@/server/db";
import { profile } from "@/server/trader";

export const metadata: Metadata = { title: "My profile" };

export default async function ProfilePage() {
  const s = await requirePage(["trader"]);
  const p = (await profile(s.sub))!;
  const activity = await q<{ action: string; target: string | null; created_at: string }>(
    "SELECT action, target, created_at::text FROM audit_log WHERE actor_id=$1 ORDER BY created_at DESC LIMIT 8",
    [s.sub],
  );
  const rows: [string, string][] = [
    ["Name", `${p.first_name} ${p.last_name}`],
    ["Phone", `${p.phone}${p.phone_verified ? " ✓ verified" : ""}`],
    ["Email", p.email || "—"],
    ["Username", p.username || "—"],
    ["NRC", p.nrc_masked || "—"],
    ["Date of birth", p.date_of_birth || "—"],
    ["Business", p.business_name || "—"],
    ["Category", p.category || "—"],
    ["Location", `${p.location ?? "—"}, ${p.province ?? ""}`],
    ["Member since", dateTime(p.created_at)],
  ];
  return (
    <div className="space-y-5">
      <h1 className="text-2xl">My profile</h1>
      <section className="card p-5">
        <h2 className="text-base">Business profile</h2>
        <dl className="mt-2 divide-y divide-line text-sm">
          {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>)}
        </dl>
      </section>
      <section className="card p-5" aria-labelledby="pin-title">
        <h2 id="pin-title" className="text-base">Security PIN</h2>
        <p className="mt-1 text-sm text-muted">A 4-digit PIN lets you use Kalata on any phone by USSD. {p.has_pin ? "Your PIN is set." : "You haven't set a PIN yet."}</p>
        <div className="mt-4"><PinForm demo={p.is_demo} /></div>
        <Link href="/ussd" className="btn-link mt-2 text-sm"><Smartphone className="mr-1 size-4" /> Try the USSD simulator</Link>
      </section>
      <section className="card p-5">
        <h2 className="text-base">Recent account activity</h2>
        <ul className="mt-2 divide-y divide-line text-sm">
          {activity.map((a, i) => <li key={i} className="flex justify-between gap-3 py-2"><span>{a.action.replace(/[._]/g, " ")}</span><span className="text-muted">{dateTime(a.created_at)}</span></li>)}
        </ul>
      </section>
      <LogoutButton className="bg-white" />
    </div>
  );
}

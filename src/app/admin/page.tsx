import type { Metadata } from "next";
import Link from "next/link";
import { Kpi, StaffShell } from "@/components/staff-shell";
import { AdminLenders, AdminSettings, UserControls } from "@/components/staff-actions";
import { dateTime } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { dbMode, q } from "@/server/db";
import { getSetting } from "@/server/trader";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  const s = await requirePage(["admin"]);
  const { q: search = "", role = "" } = await searchParams;
  const term = search.trim().slice(0, 60);
  const roleOk = ["trader", "zra", "lender", "admin"].includes(role) ? role : "";
  const [counts, users, logs, lenders, rate, label] = await Promise.all([
    q<{ role: string; n: number }>("SELECT role, COUNT(*)::int AS n FROM users GROUP BY role"),
    q<{ id: string; name: string; phone: string; role: string; status: string; is_demo: boolean; created_at: string; last_login_at: string | null; lender: string | null }>(
      `SELECT u.id, u.first_name||' '||u.last_name AS name, u.phone, u.role, u.status, u.is_demo, u.created_at::text, u.last_login_at::text, l.name AS lender
         FROM users u LEFT JOIN lenders l ON l.id=u.lender_id
        WHERE ($1='' OR u.first_name ILIKE '%'||$1||'%' OR u.last_name ILIKE '%'||$1||'%' OR u.phone LIKE '%'||$1||'%' OR u.username ILIKE '%'||$1||'%')
          AND ($2='' OR u.role=$2)
        ORDER BY u.created_at DESC LIMIT 60`,
      [term, roleOk],
    ),
    q<{ action: string; target: string | null; actor_role: string | null; name: string | null; created_at: string }>(
      `SELECT a.action, a.target, a.actor_role, u.first_name||' '||u.last_name AS name, a.created_at::text
         FROM audit_log a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC LIMIT 40`,
    ),
    q<{ id: string; name: string; kind: string; min_amount: number; max_amount: number; active: boolean; is_demo: boolean }>("SELECT id, name, kind, min_amount::float, max_amount::float, active, is_demo FROM lenders ORDER BY name"),
    getSetting("est_tax_rate", "0.05"),
    getSetting("est_tax_label", ""),
  ]);
  const c = Object.fromEntries(counts.map((x) => [x.role, x.n]));

  return (
    <StaffShell area="Admin" name={s.name} demo={!!s.demo} nav={[{ href: "#users", label: "Users" }, { href: "#lenders", label: "Lenders" }, { href: "#settings", label: "Settings" }, { href: "#audit", label: "Audit trail" }, { href: "/zra", label: "ZRA view" }]}>
      <h1 className="text-2xl">Platform administration</h1>
      <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Traders" value={String(c.trader ?? 0)} />
        <Kpi label="ZRA staff" value={String(c.zra ?? 0)} />
        <Kpi label="Lender staff" value={String(c.lender ?? 0)} />
        <Kpi label="Admins" value={String(c.admin ?? 0)} />
        <Kpi label="Database" value={{ postgres: "PostgreSQL", shared: "Shared storage", embedded: "Temporary" }[dbMode()]} note={{ postgres: "Persistent", shared: "Persistent (Blob) — move to PostgreSQL to scale", embedded: "Resets on restart" }[dbMode()]} tone={dbMode() === "embedded" ? "gold" : "ok"} />
      </section>

      <section id="users" className="card mt-6 scroll-mt-28 p-5">
        <h2 className="text-base">Accounts</h2>
        <form className="mt-3 flex flex-wrap gap-2">
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" defaultValue={term} placeholder="Search name, phone or username" className="field !h-11 max-w-xs" />
          <label htmlFor="role" className="sr-only">Role</label>
          <select id="role" name="role" defaultValue={roleOk} className="field !h-11 !w-40 appearance-none px-4">
            <option value="">All roles</option>
            {["trader", "zra", "lender", "admin"].map((r) => <option key={r}>{r}</option>)}
          </select>
          <button className="btn-dark !min-h-11">Search</button>
          {(term || roleOk) && <Link href="/admin#users" className="btn-link">Clear</Link>}
        </form>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs text-muted"><tr><th className="py-2 pr-3">Name</th><th className="pr-3">Phone</th><th className="pr-3">Joined</th><th className="pr-3">Last sign-in</th><th className="pr-3">Role / status</th></tr></thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 pr-3 font-semibold">{u.name}{u.is_demo && <span className="pill ml-1 bg-info-soft text-info">demo</span>}{u.lender && <span className="block text-xs font-normal text-muted">{u.lender}</span>}</td>
                  <td className="pr-3 font-mono text-xs">{u.phone.slice(0, 7)}•••{u.phone.slice(-2)}</td>
                  <td className="pr-3 text-xs">{dateTime(u.created_at)}</td>
                  <td className="pr-3 text-xs">{u.last_login_at ? dateTime(u.last_login_at) : "—"}</td>
                  <td className="py-2"><UserControls id={u.id} role={u.role} status={u.status} self={u.id === s.sub} lenders={lenders.filter((l) => l.active)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="lenders" className="card mt-4 scroll-mt-28 p-5">
        <h2 className="text-base">Lenders</h2>
        <p className="mt-1 text-sm text-muted">Add only lenders that have agreed to take part. To give lender staff access, set their account&apos;s role to <em>lender</em> above and choose the lender.</p>
        <div className="mt-4"><AdminLenders lenders={lenders} /></div>
      </section>

      <section id="settings" className="card mt-4 scroll-mt-28 p-5">
        <h2 className="text-base">Tax estimate settings</h2>
        <p className="mt-1 text-sm text-muted">Used only for traders&apos; <em>estimated</em> obligations. Confirm current rates and thresholds with ZRA before changing.</p>
        <div className="mt-4"><AdminSettings rate={rate} label={label} /></div>
      </section>

      <section id="audit" className="card mt-4 scroll-mt-28 p-5">
        <h2 className="text-base">Audit trail (latest 40)</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {logs.map((l, i) => (
            <li key={i} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2">
              <span><strong>{l.action}</strong>{l.target ? <span className="text-muted"> · {l.target}</span> : null}</span>
              <span className="text-xs text-muted">{l.name ?? "system"}{l.actor_role ? ` (${l.actor_role})` : ""} · {dateTime(l.created_at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </StaffShell>
  );
}

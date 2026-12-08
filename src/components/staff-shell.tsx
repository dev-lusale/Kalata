import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./brand";
import { LogoutButton } from "./trader-nav";

export function StaffShell({ area, name, nav, children, demo }: { area: string; name: string; nav: { href: string; label: string }[]; children: ReactNode; demo: boolean }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
          <Link href="/"><Logo /></Link>
          <span className="pill bg-gold">{area}</span>
          <nav aria-label="Sections" className="order-last flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto">
            {nav.map((n) => <Link key={n.href} href={n.href} className="inline-flex min-h-10 items-center whitespace-nowrap rounded-full px-3 text-sm font-semibold text-graphite hover:bg-cream">{n.label}</Link>)}
          </nav>
          <span className="flex-1" />
          <span className="text-sm text-muted">{name}</span>
          <LogoutButton />
        </div>
        {demo && <p className="bg-info-soft px-5 py-1.5 text-center text-xs text-info">Demo environment — figures come from simulated demo data, not real traders or real tax revenue.</p>}
      </header>
      <main id="main" className="mx-auto max-w-6xl px-5 py-6">{children}</main>
    </div>
  );
}

export function Kpi({ label, value, note, tone = "white" }: { label: string; value: string; note?: string; tone?: "white" | "gold" | "ok" | "cream" }) {
  const bg = tone === "gold" ? "bg-gold" : tone === "ok" ? "bg-ok-soft" : tone === "cream" ? "bg-gold-soft" : "bg-white";
  return (
    <div className={`rounded-[1.4rem] p-4 shadow-[0_10px_30px_-20px_rgba(27,27,29,0.35)] ${bg}`}>
      <p className="text-xs font-semibold text-graphite">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums">{value}</p>
      {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
    </div>
  );
}

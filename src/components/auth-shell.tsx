import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./brand";

/** Yellow header + white card, after the reference design (Login / Join Us / Secure Account). */
export function AuthShell({ big, sub, title, intro, children, footer }: { big: string; sub: string; title: string; intro: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-hidden bg-paper">
      <div aria-hidden className="absolute inset-x-0 top-0 h-[27rem] bg-gold [clip-path:polygon(0_0,100%_0,100%_82%,0_100%)] sm:h-[30rem]" />
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-10 pt-[max(env(safe-area-inset-top),1.5rem)]">
        <Link href="/" className="mx-auto"><Logo /></Link>
        <header className="mt-8 text-center">
          <h1 className="text-5xl font-extrabold leading-none sm:text-6xl">{big}</h1>
          <p className="mt-2 text-2xl font-medium sm:text-[1.7rem]">{sub}</p>
        </header>
        <main className="card mt-8 p-6 sm:p-7">
          <h2 className="text-center text-[1.65rem]">{title}</h2>
          <p className="mx-auto mt-2 max-w-xs text-center text-sm leading-relaxed text-muted">{intro}</p>
          <div className="mt-6">{children}</div>
        </main>
        {footer && <div className="mt-6">{footer}</div>}
        <p className="mt-auto pt-8 text-center text-xs text-muted">Every Kwacha Counts. Every Trader Matters.</p>
      </div>
    </div>
  );
}

export function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return <p id={id} className="mt-1.5 px-2 text-sm text-bad">{msg}</p>;
}

export function Alert({ kind = "error", children }: { kind?: "error" | "ok" | "info"; children: ReactNode }) {
  const cls = kind === "error" ? "bg-bad-soft text-bad" : kind === "ok" ? "bg-ok-soft text-ok" : "bg-info-soft text-info";
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-2xl px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BadgeCheck, Home, LogOut, PiggyBank, ReceiptText, Wallet } from "lucide-react";

const tabs = [
  { href: "/app", label: "Home", icon: Home },
  { href: "/app/save", label: "Tax Pot", icon: PiggyBank },
  { href: "/app/history", label: "History", icon: ReceiptText },
  { href: "/app/score", label: "Score", icon: BadgeCheck },
  { href: "/app/opportunities", label: "Finance", icon: Wallet },
];

export function TraderNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:sticky md:top-0 md:h-dvh md:w-60 md:border-r md:border-t-0 md:pb-0">
      <ul className="mx-auto flex max-w-lg md:mt-24 md:max-w-none md:flex-col md:gap-1 md:px-3">
        {tabs.map((t) => {
          const active = t.href === "/app" ? path === "/app" : path.startsWith(t.href);
          return (
            <li key={t.href} className="flex-1 md:flex-none">
              <Link href={t.href} aria-current={active ? "page" : undefined} className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold md:min-h-12 md:flex-row md:justify-start md:gap-3 md:rounded-2xl md:px-4 md:text-sm ${active ? "text-ink md:bg-gold" : "text-muted hover:text-ink"}`}>
                <span className={`grid h-8 w-12 place-items-center rounded-full md:h-auto md:w-auto ${active ? "bg-gold md:bg-transparent" : ""}`}>
                  <t.icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function LogoutButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/");
        router.refresh();
      }}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-graphite hover:bg-white ${className}`}
    >
      <LogOut className="size-4" /> Sign out
    </button>
  );
}

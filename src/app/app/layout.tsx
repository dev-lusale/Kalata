import Link from "next/link";
import { Logo } from "@/components/brand";
import { LogoutButton, TraderNav } from "@/components/trader-nav";
import { UserRound } from "lucide-react";
import { requirePage } from "@/server/auth";
import { dbMode } from "@/server/db";

export default async function TraderLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const s = await requirePage(["trader"]);
  return (
    <div className="min-h-dvh md:flex">
      <TraderNav />
      <div className="min-w-0 flex-1 pb-24 md:pb-10">
        <header className="sticky top-0 z-30 border-b border-line/60 bg-cream/90 backdrop-blur">
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-5 py-3">
            <Link href="/app" aria-label="Kalata home"><Logo /></Link>
            <span className="flex-1" />
            <Link href="/app/profile" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-3 text-sm font-semibold shadow-sm">
              <UserRound className="size-4" /> {s.name}
            </Link>
            <LogoutButton className="hidden sm:inline-flex" />
          </div>
          {(s.demo || dbMode() === "embedded") && (
            <p className="bg-info-soft px-5 py-1.5 text-center text-xs text-info">
              Demo environment — payments, SMS and ZRA confirmations are simulated{dbMode() === "embedded" ? "; demo data resets when the server restarts" : ""}.
            </p>
          )}
        </header>
        <main id="main" className="mx-auto max-w-3xl px-5 pt-5">{children}</main>
      </div>
    </div>
  );
}

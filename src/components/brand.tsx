import Image from "next/image";

export function Logo({ className = "", dark = true }: { className?: string; dark?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <span className={`grid size-9 shrink-0 place-items-center rounded-xl bg-white shadow-sm ${dark ? "ring-1 ring-black/5" : ""}`}>
        <Image src="/brand/kalata-k.png" alt="" width={256} height={256} priority className="size-7 object-contain" />
      </span>
      <span className="text-xl">KALATA</span>
    </span>
  );
}

export function SimBadge({ children = "Simulated" }: { children?: React.ReactNode }) {
  return <span className="sim-badge" title="No live integration — demonstration only">{children}</span>;
}

export function Logo({ className = "", dark = true }: { className?: string; dark?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <svg viewBox="0 0 64 64" aria-hidden className="size-8 shrink-0">
        <rect width="64" height="64" rx="16" fill={dark ? "#1b1b1d" : "#ffffff"} />
        <path d="M20 14h8v15l13-15h10L37 30l15 20H42L31 35l-3 3v12h-8z" fill="#f8b73a" />
      </svg>
      <span className="text-xl">KALATA</span>
    </span>
  );
}

export function SimBadge({ children = "Simulated" }: { children?: React.ReactNode }) {
  return <span className="sim-badge" title="No live integration — demonstration only">{children}</span>;
}

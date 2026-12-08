/** Small, dependency-free SVG charts designed to be read at a glance. */

export function ScoreRing({ score, size = 132, label = "Compliance score" }: { score: number; size?: number; label?: string }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score)) / 100;
  const color = score >= 80 ? "#2f9e4f" : score >= 60 ? "#e9a21a" : score >= 40 ? "#d98a1c" : "#c2412d";
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} role="img" aria-label={`${label}: ${score} out of 100`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="#efeadf" strokeWidth="12" />
      <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 60 60)" />
      <text x="60" y="62" textAnchor="middle" fontSize="30" fontWeight="700" fill="#1b1b1d">{score}</text>
      <text x="60" y="82" textAnchor="middle" fontSize="11" fill="#6b6b72">out of 100</text>
    </svg>
  );
}

export function Progress({ value, max, label, tone = "gold" }: { value: number; max: number; label: string; tone?: "gold" | "ok" | "ink" }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const bg = tone === "ok" ? "bg-ok" : tone === "ink" ? "bg-ink" : "bg-gold";
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-3 w-full overflow-hidden rounded-full bg-[#efeadf]">
      <div className={`h-full rounded-full ${bg} transition-all`} style={{ width: `${pct}%` }} />
    </div>
  );
}

type Bar = { label: string; value: number; sub?: string; highlight?: boolean };

/** Vertical bars with a text summary for screen readers. */
export function Bars({ data, height = 120, format = (n: number) => String(Math.round(n)), title }: { data: Bar[]; height?: number; format?: (n: number) => string; title: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure>
      <figcaption className="sr-only">{title}: {data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}</figcaption>
      <div aria-hidden className="flex items-end gap-1.5" style={{ height }}>
        {data.map((d, i) => (
          <div key={i} className="group relative flex h-full flex-1 flex-col justify-end">
            <div
              className={`w-full rounded-t-md transition-all ${d.highlight ? "bg-ink" : d.value > 0 ? "bg-gold" : "bg-[#efeadf]"}`}
              style={{ height: `${Math.max(d.value > 0 ? 6 : 3, (d.value / max) * 100)}%` }}
            />
            <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-[0.65rem] text-white group-hover:block">{format(d.value)}</span>
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-1.5 flex gap-1.5">
        {data.map((d, i) => <span key={i} className="flex-1 truncate text-center text-[0.65rem] text-muted">{d.label}</span>)}
      </div>
    </figure>
  );
}

/** Horizontal bars for category / region breakdowns. */
export function HBars({ data, format = (n: number) => String(n), title }: { data: Bar[]; format?: (n: number) => string; title: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure>
      <figcaption className="sr-only">{title}</figcaption>
      <ul className="space-y-2.5">
        {data.map((d) => (
          <li key={d.label}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{d.label}</span>
              <span className="shrink-0 tabular-nums text-muted">{format(d.value)}{d.sub ? ` · ${d.sub}` : ""}</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[#efeadf]">
              <div className="h-full rounded-full bg-gold" style={{ width: `${(d.value / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Simple line chart (e.g. score history). */
export function Line({ data, title, min = 0, max = 100, height = 110 }: { data: { label: string; value: number }[]; title: string; min?: number; max?: number; height?: number }) {
  const w = 300;
  const h = 100;
  const x = (i: number) => (data.length <= 1 ? w / 2 : (i / (data.length - 1)) * (w - 16) + 8);
  const y = (v: number) => h - 8 - ((v - min) / (max - min || 1)) * (h - 16);
  const path = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  return (
    <figure>
      <figcaption className="sr-only">{title}: {data.map((d) => `${d.label} ${d.value}`).join(", ")}</figcaption>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={height} aria-hidden preserveAspectRatio="none">
        {[25, 50, 75].map((g) => <line key={g} x1="0" x2={w} y1={y(g)} y2={y(g)} stroke="#efeadf" strokeDasharray="3 4" />)}
        <path d={`${path} L${x(data.length - 1)},${h} L${x(0)},${h} Z`} fill="#f8b73a" opacity="0.18" />
        <path d={path} fill="none" stroke="#1b1b1d" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {data.map((d, i) => <circle key={i} cx={x(i)} cy={y(d.value)} r="3.5" fill="#f8b73a" stroke="#1b1b1d" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />)}
      </svg>
      <div aria-hidden className="mt-1 flex justify-between text-[0.65rem] text-muted">
        <span>{data[0]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </figure>
  );
}

import type { Metadata } from "next";
import { Info, Lightbulb } from "lucide-react";
import { Line, Progress, ScoreRing } from "@/components/charts";
import { shortDate } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { uuid } from "@/server/crypto";
import { q, q1 } from "@/server/db";
import { computeScore, recommendations, weeklyScores } from "@/server/score";

export const metadata: Metadata = { title: "Compliance score" };

export default async function ScorePage() {
  const s = await requirePage(["trader"]);
  const now = await computeScore(s.sub);
  // Keep a daily snapshot for history.
  const last = await q1<{ fresh: boolean }>("SELECT computed_at > now() - interval '1 day' AS fresh FROM score_history WHERE user_id=$1 ORDER BY computed_at DESC LIMIT 1", [s.sub]);
  if (!last?.fresh) await q("INSERT INTO score_history(id, user_id, score, factors) VALUES ($1,$2,$3,$4)", [uuid(), s.sub, now.score, JSON.stringify(now.factors)]);
  // Score history: recomputed for each of the last 8 weeks.
  const weeks = (await weeklyScores(s.sub, 8)).map((w) => ({ label: shortDate(w.iso), value: w.value }));
  const change = weeks.length > 1 ? weeks[weeks.length - 1].value - weeks[0].value : 0;
  const recs = recommendations(now);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl">Compliance score</h1>
      <section className="card flex flex-col items-center gap-4 p-6 sm:flex-row">
        <ScoreRing score={now.score} size={150} />
        <div className="text-center sm:text-left">
          <p className="text-2xl font-bold">{now.band}</p>
          <p className="mt-1 text-sm text-muted">{change === 0 ? "No change" : change > 0 ? `Up ${change} points` : `Down ${Math.abs(change)} points`} over 8 weeks</p>
          <p className="mt-3 text-sm leading-relaxed">Your score shows how consistently your business is recorded, saves for tax and pays tax. It is calculated the same way for everyone.</p>
        </div>
      </section>

      <section className="card p-5" aria-labelledby="hist">
        <h2 id="hist" className="text-base">Score history (weekly)</h2>
        <div className="mt-3"><Line data={weeks} title="Weekly compliance score" /></div>
      </section>

      <section className="card p-5" aria-labelledby="factors">
        <h2 id="factors" className="text-base">What affects your score</h2>
        <ul className="mt-4 space-y-4">
          {now.factors.map((f) => (
            <li key={f.key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{f.label}</span>
                <span className="shrink-0 text-sm tabular-nums"><strong>{f.points}</strong><span className="text-muted"> / {f.weight}</span></span>
              </div>
              <div className="mt-1.5"><Progress value={f.points} max={f.weight} label={f.label} tone={f.points / f.weight >= 0.7 ? "ok" : "gold"} /></div>
              <p className="mt-1 text-xs text-muted">{f.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      {recs.length > 0 && (
        <section className="rounded-[1.5rem] bg-gold-soft p-5" aria-labelledby="recs">
          <h2 id="recs" className="flex items-center gap-2 text-base"><Lightbulb className="size-5" /> How to improve</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">{recs.map((r) => <li key={r}>{r}</li>)}</ol>
        </section>
      )}

      <p className="flex gap-2 px-1 text-xs text-muted">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Voluntary savings show saving discipline but are not proof of tax compliance — only ZRA-confirmed payments count as tax paid. The score never guarantees a loan; lenders make their own decisions.
      </p>
    </div>
  );
}

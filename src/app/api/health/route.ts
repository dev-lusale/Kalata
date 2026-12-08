import { dbMode, q } from "@/server/db";
import { computeScore } from "@/server/score";
import { potSummary } from "@/server/trader";
import { DEMO } from "@/server/seed";

export async function GET() {
  const started = Date.now();
  const [c] = await q<{ users: number; tx: number; acts: number }>(
    "SELECT (SELECT COUNT(*) FROM users)::int AS users, (SELECT COUNT(*) FROM transactions)::int AS tx, (SELECT COUNT(*) FROM business_activity)::int AS acts",
  );
  const demo = process.env.NODE_ENV !== "production" ? { score: await computeScore(DEMO.trader), pot: await potSummary(DEMO.trader) } : undefined;
  return Response.json({ ok: true, db: dbMode(), counts: c, ms: Date.now() - started, demo });
}

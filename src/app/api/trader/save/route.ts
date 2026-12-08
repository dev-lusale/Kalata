import { audit, requireApi } from "@/server/auth";
import { reference, uuid } from "@/server/crypto";
import { q, q1 } from "@/server/db";
import { collectMobileMoney } from "@/server/integrations";
import { readJson } from "@/server/validate";

/** Save for Tax: voluntary contribution into the Tax Pot via (simulated) mobile money. */
export async function POST(req: Request) {
  const s = await requireApi(["trader"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const amount = Math.round(Number(b.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount < 1 || amount > 10000) return Response.json({ error: "Enter an amount between K1 and K10,000." }, { status: 400 });

  const u = await q1<{ phone: string }>("SELECT phone FROM users WHERE id=$1", [s.sub]);
  const id = uuid();
  const ref = reference("SAV");
  await q(`INSERT INTO transactions(id, user_id, type, amount, channel, provider, status, reference) VALUES ($1,$2,'contribution',$3,'app','mobile_money_sim','pending',$4)`, [id, s.sub, amount, ref]);
  const r = await collectMobileMoney({ phone: u!.phone, amount, narration: "Kalata Tax Pot" });
  await q("UPDATE transactions SET status=$2, external_ref=$3, confirmed_at=CASE WHEN $2='confirmed' THEN now() END WHERE id=$1", [id, r.status, r.providerRef]);
  await audit(s, "taxpot.contribution", ref, { amount, status: r.status, simulated: true });
  if (r.status !== "confirmed") return Response.json({ error: "The payment didn't go through. Nothing was taken." }, { status: 402 });
  return Response.json({ ok: true, reference: ref, simulated: true });
}

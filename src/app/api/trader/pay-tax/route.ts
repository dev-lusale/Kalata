import { audit, requireApi } from "@/server/auth";
import { reference, uuid } from "@/server/crypto";
import { q } from "@/server/db";
import { potSummary } from "@/server/trader";
import { readJson } from "@/server/validate";

/**
 * Send money from the Tax Pot to ZRA. The payment is recorded as PENDING and only
 * becomes CONFIRMED when ZRA (or an authorised payment channel) confirms it.
 */
export async function POST(req: Request) {
  const s = await requireApi(["trader"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const amount = Math.round(Number(b.amount) * 100) / 100;
  const period = String(b.period ?? "");
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return Response.json({ error: "Choose the tax month you are paying for." }, { status: 400 });
  const pot = await potSummary(s.sub);
  if (!Number.isFinite(amount) || amount < 1) return Response.json({ error: "Enter an amount of at least K1." }, { status: 400 });
  if (amount > pot.balance) return Response.json({ error: "That's more than your Tax Pot balance." }, { status: 400 });

  const ref = reference("TAX");
  await q(
    `INSERT INTO transactions(id, user_id, type, amount, channel, provider, status, reference, tax_period) VALUES ($1,$2,'tax_payment',$3,'app','zra_sim','pending',$4,$5)`,
    [uuid(), s.sub, amount, ref, period],
  );
  await audit(s, "tax.payment_submitted", ref, { amount, period, simulated: true });
  return Response.json({ ok: true, reference: ref, status: "pending" });
}

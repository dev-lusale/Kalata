import { audit, requireApi } from "@/server/auth";
import { uuid } from "@/server/crypto";
import { num, q, q1 } from "@/server/db";
import { readJson } from "@/server/validate";

export async function POST(req: Request) {
  const s = await requireApi(["trader"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const lenderId = String(b.lenderId ?? "");
  const amount = Number(b.amount);
  const term = Number(b.termMonths);
  const purpose = String(b.purpose ?? "").trim().slice(0, 200);
  const lender = await q1<{ name: string; min_amount: number; max_amount: number }>("SELECT name, min_amount, max_amount FROM lenders WHERE id=$1 AND active", [lenderId]);
  if (!lender) return Response.json({ error: "Lender not found." }, { status: 404 });
  if (!(amount >= num(lender.min_amount) && amount <= num(lender.max_amount))) {
    return Response.json({ error: `This lender accepts K${num(lender.min_amount)}–K${num(lender.max_amount)}.` }, { status: 400 });
  }
  if (!(Number.isInteger(term) && term >= 1 && term <= 36)) return Response.json({ error: "Choose a term of 1–36 months." }, { status: 400 });
  if (purpose.length < 5) return Response.json({ error: "Tell the lender what the money is for." }, { status: 400 });
  const consent = await q1("SELECT 1 FROM consents WHERE trader_id=$1 AND lender_id=$2 AND revoked_at IS NULL", [s.sub, lenderId]);
  if (!consent) return Response.json({ error: "Share your records with this lender first so they can assess your application." }, { status: 400 });
  const open = await q1("SELECT 1 FROM loan_applications WHERE trader_id=$1 AND lender_id=$2 AND status IN ('submitted','under_review')", [s.sub, lenderId]);
  if (open) return Response.json({ error: "You already have an open application with this lender." }, { status: 409 });
  await q("INSERT INTO loan_applications(id, trader_id, lender_id, amount, term_months, purpose, status) VALUES ($1,$2,$3,$4,$5,$6,'submitted')", [uuid(), s.sub, lenderId, amount, term, purpose]);
  await audit(s, "loan.applied", lender.name, { amount, term });
  return Response.json({ ok: true });
}

export async function PATCH(req: Request) {
  const s = await requireApi(["trader"]);
  if (s instanceof Response) return s;
  const { id } = await readJson(req);
  const r = await q<{ id: string }>("UPDATE loan_applications SET status='withdrawn', updated_at=now() WHERE id=$1 AND trader_id=$2 AND status IN ('submitted','under_review') RETURNING id", [String(id), s.sub]);
  if (!r.length) return Response.json({ error: "This application can't be withdrawn." }, { status: 400 });
  await audit(s, "loan.withdrawn", String(id));
  return Response.json({ ok: true });
}

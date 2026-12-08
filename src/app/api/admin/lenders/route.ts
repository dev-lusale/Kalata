import { audit, requireApi } from "@/server/auth";
import { uuid } from "@/server/crypto";
import { q } from "@/server/db";
import { readJson } from "@/server/validate";

export async function POST(req: Request) {
  const s = await requireApi(["admin"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const name = String(b.name ?? "").trim().slice(0, 80);
  const kind = String(b.kind ?? "").trim().slice(0, 40);
  const description = String(b.description ?? "").trim().slice(0, 200);
  const min = Number(b.minAmount);
  const max = Number(b.maxAmount);
  if (name.length < 2 || !kind || description.length < 5) return Response.json({ error: "Enter the lender's name, type and what they offer." }, { status: 400 });
  if (!(min > 0 && max >= min && max <= 10_000_000)) return Response.json({ error: "Check the loan amounts." }, { status: 400 });
  const id = uuid();
  await q("INSERT INTO lenders(id, name, kind, description, min_amount, max_amount, is_demo, active) VALUES ($1,$2,$3,$4,$5,$6,false,true)", [id, name, kind, description, min, max]);
  await audit(s, "admin.lender_added", id, { name });
  return Response.json({ ok: true, id });
}

export async function PATCH(req: Request) {
  const s = await requireApi(["admin"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const id = String(b.id ?? "");
  const active = b.active === true;
  await q("UPDATE lenders SET active=$2 WHERE id=$1", [id, active]);
  await audit(s, "admin.lender_updated", id, { active });
  return Response.json({ ok: true });
}

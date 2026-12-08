import { audit, requireApi } from "@/server/auth";
import { uuid } from "@/server/crypto";
import { q, q1 } from "@/server/db";
import { readJson } from "@/server/validate";

/** Grant or revoke a lender's access to the trader's records. */
export async function POST(req: Request) {
  const s = await requireApi(["trader"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const lenderId = String(b.lenderId ?? "");
  const lender = await q1<{ id: string; name: string }>("SELECT id, name FROM lenders WHERE id=$1 AND active", [lenderId]);
  if (!lender) return Response.json({ error: "Lender not found." }, { status: 404 });
  if (b.grant === true) {
    const has = await q1("SELECT 1 FROM consents WHERE trader_id=$1 AND lender_id=$2 AND revoked_at IS NULL", [s.sub, lenderId]);
    if (!has) await q("INSERT INTO consents(id, trader_id, lender_id) VALUES ($1,$2,$3)", [uuid(), s.sub, lenderId]);
    await audit(s, "consent.granted", lender.name);
  } else {
    await q("UPDATE consents SET revoked_at=now() WHERE trader_id=$1 AND lender_id=$2 AND revoked_at IS NULL", [s.sub, lenderId]);
    await audit(s, "consent.revoked", lender.name);
  }
  return Response.json({ ok: true });
}

import { audit, requireApi } from "@/server/auth";
import { q } from "@/server/db";
import { lenderOf } from "@/server/lender";
import { readJson } from "@/server/validate";

export async function POST(req: Request) {
  const s = await requireApi(["lender"]);
  if (s instanceof Response) return s;
  const lender = await lenderOf(s.sub);
  if (!lender) return Response.json({ error: "Not linked to a lender." }, { status: 403 });
  const b = await readJson(req);
  const status = String(b.status ?? "");
  if (!["under_review", "approved", "declined"].includes(status)) return Response.json({ error: "Invalid status." }, { status: 400 });
  const note = String(b.note ?? "").trim().slice(0, 300) || null;
  const r = await q<{ id: string }>(
    `UPDATE loan_applications a SET status=$3, decision_note=COALESCE($4, decision_note), updated_at=now()
      WHERE a.id=$1 AND a.lender_id=$2 AND a.status IN ('submitted','under_review')
        AND EXISTS (SELECT 1 FROM consents c WHERE c.lender_id=$2 AND c.trader_id=a.trader_id AND c.revoked_at IS NULL)
      RETURNING a.id`,
    [String(b.id ?? ""), lender.id, status, note],
  );
  if (!r.length) return Response.json({ error: "Application not found or already decided." }, { status: 404 });
  await audit(s, `lender.application_${status}`, r[0].id);
  return Response.json({ ok: true });
}

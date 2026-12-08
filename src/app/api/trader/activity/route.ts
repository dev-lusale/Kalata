import { audit, requireApi } from "@/server/auth";
import { uuid } from "@/server/crypto";
import { q } from "@/server/db";
import { readJson } from "@/server/validate";

/** Self-reported daily sales (counted as unverified business activity). */
export async function POST(req: Request) {
  const s = await requireApi(["trader"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const sales = Number(b.sales);
  const day = String(b.day ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return Response.json({ error: "Choose a date." }, { status: 400 });
  const d = new Date(`${day}T12:00:00Z`).getTime();
  if (d > Date.now() + 86400000 || d < Date.now() - 31 * 86400000) return Response.json({ error: "You can record sales for the last 30 days." }, { status: 400 });
  if (!(sales >= 0 && sales <= 500000)) return Response.json({ error: "Check the sales amount." }, { status: 400 });
  await q(
    `INSERT INTO business_activity(id, user_id, day, sales, source, verified) VALUES ($1,$2,$3,$4,'self_reported',FALSE)
     ON CONFLICT (user_id, day, source) DO UPDATE SET sales=$4`,
    [uuid(), s.sub, day, sales],
  );
  await audit(s, "activity.self_reported", day, { sales });
  return Response.json({ ok: true });
}

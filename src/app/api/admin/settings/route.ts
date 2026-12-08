import { audit, requireApi } from "@/server/auth";
import { q } from "@/server/db";
import { readJson } from "@/server/validate";

export async function PATCH(req: Request) {
  const s = await requireApi(["admin"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const pct = Number(b.ratePercent);
  const label = String(b.label ?? "").trim().slice(0, 200);
  if (!(pct >= 0 && pct <= 30)) return Response.json({ error: "Rate must be between 0% and 30%." }, { status: 400 });
  if (label.length < 10) return Response.json({ error: "Keep a clear note explaining this is an estimate." }, { status: 400 });
  await q("INSERT INTO settings(key, value) VALUES ('est_tax_rate',$1) ON CONFLICT (key) DO UPDATE SET value=$1", [String(pct / 100)]);
  await q("INSERT INTO settings(key, value) VALUES ('est_tax_label',$1) ON CONFLICT (key) DO UPDATE SET value=$1", [label]);
  await audit(s, "admin.settings_updated", "est_tax_rate", { pct });
  return Response.json({ ok: true });
}

import { audit, requireApi } from "@/server/auth";
import { q, q1 } from "@/server/db";
import { readJson } from "@/server/validate";

export async function PATCH(req: Request) {
  const s = await requireApi(["admin"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const id = String(b.id ?? "");
  if (id === s.sub) return Response.json({ error: "You can't change your own account here." }, { status: 400 });
  const role = String(b.role ?? "");
  const status = String(b.status ?? "");
  const lenderId = b.lenderId ? String(b.lenderId) : null;
  if (!["trader", "zra", "lender", "admin"].includes(role) || !["active", "suspended"].includes(status)) return Response.json({ error: "Invalid role or status." }, { status: 400 });
  if (role === "lender" && !(lenderId && (await q1("SELECT 1 FROM lenders WHERE id=$1", [lenderId])))) return Response.json({ error: "Choose the lender this account works for." }, { status: 400 });
  const before = await q1<{ role: string; status: string }>("SELECT role, status FROM users WHERE id=$1", [id]);
  if (!before) return Response.json({ error: "User not found." }, { status: 404 });
  await q("UPDATE users SET role=$2, status=$3, lender_id=$4 WHERE id=$1", [id, role, status, role === "lender" ? lenderId : null]);
  await audit(s, "admin.user_updated", id, { from: before, to: { role, status } });
  return Response.json({ ok: true });
}

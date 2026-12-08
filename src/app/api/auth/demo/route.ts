import { audit, createSession, demoEnabled, type Role } from "@/server/auth";
import { q1 } from "@/server/db";
import { DEMO } from "@/server/seed";
import { readJson } from "@/server/validate";

/** One-tap demo sign-in (no passwords). Disable with DEMO_LOGIN=false. */
export async function POST(req: Request) {
  if (!demoEnabled()) return Response.json({ error: "Demo accounts are switched off." }, { status: 403 });
  const { role } = await readJson(req);
  const id = ({ trader: DEMO.trader, zra: DEMO.zra, lender: DEMO.lender, admin: DEMO.admin } as Record<string, string>)[String(role)];
  if (!id) return Response.json({ error: "Unknown demo account." }, { status: 400 });
  const u = await q1<{ id: string; role: Role; first_name: string; lender_id: string | null; is_demo: boolean }>(
    "SELECT id, role, first_name, lender_id, is_demo FROM users WHERE id=$1",
    [id],
  );
  if (!u || !u.is_demo) return Response.json({ error: "Demo data isn't available." }, { status: 404 });
  await createSession({ sub: u.id, role: u.role, name: u.first_name, lenderId: u.lender_id, demo: true });
  await audit({ sub: u.id, role: u.role }, "auth.demo_login");
  return Response.json({ ok: true, role: u.role });
}

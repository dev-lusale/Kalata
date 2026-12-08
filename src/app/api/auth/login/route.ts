import { normalizePhone } from "@/lib/format";
import { audit, clearHits, clientIp, createSession, hit, limited, type Role } from "@/server/auth";
import { verifySecret } from "@/server/crypto";
import { q, q1 } from "@/server/db";
import { readJson } from "@/server/validate";

export async function POST(req: Request) {
  const b = await readJson(req);
  const identifier = String(b.identifier ?? "").trim().toLowerCase().slice(0, 120);
  const password = String(b.password ?? "");
  const ip = await clientIp();
  const key = `login:${ip}`;
  if (limited(key)) return Response.json({ error: "Too many attempts. Please wait 15 minutes and try again." }, { status: 429 });
  if (!identifier || !password) return Response.json({ error: "Enter your phone number or email, and your password." }, { status: 400 });

  const phone = normalizePhone(identifier);
  const u = await q1<{ id: string; role: Role; first_name: string; password_hash: string | null; status: string; lender_id: string | null }>(
    "SELECT id, role, first_name, password_hash, status, lender_id FROM users WHERE phone=$1 OR lower(email)=$2 OR username=$2 LIMIT 1",
    [phone ?? "-", identifier],
  );
  const ok = !!u && u.status === "active" && (await verifySecret(password, u.password_hash));
  if (!ok || !u) {
    hit(key);
    await new Promise((r) => setTimeout(r, 400));
    return Response.json({ error: "Those details don't match an account." }, { status: 401 });
  }
  clearHits(key);
  const adminPhone = normalizePhone(process.env.ADMIN_PHONE ?? "");
  if (adminPhone && u.role !== "admin" && (await q1("SELECT 1 FROM users WHERE id=$1 AND phone=$2", [u.id, adminPhone]))) {
    await q("UPDATE users SET role='admin', lender_id=NULL WHERE id=$1", [u.id]);
    await audit({ sub: u.id, role: "admin" }, "admin.bootstrap", u.id);
    u.role = "admin";
    u.lender_id = null;
  }
  await createSession({ sub: u.id, role: u.role, name: u.first_name, lenderId: u.lender_id }, b.remember === true);
  await q("UPDATE users SET last_login_at=now() WHERE id=$1", [u.id]);
  await audit({ sub: u.id, role: u.role }, "auth.login");
  return Response.json({ ok: true, role: u.role });
}

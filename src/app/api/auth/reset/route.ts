import { normalizePhone } from "@/lib/format";
import { audit } from "@/server/auth";
import { hashSecret } from "@/server/crypto";
import { q, q1 } from "@/server/db";
import { checkOtp } from "@/server/otp";
import { passwordProblem, readJson } from "@/server/validate";

export async function POST(req: Request) {
  const b = await readJson(req);
  const phone = normalizePhone(String(b.phone ?? ""));
  const code = String(b.otp ?? "");
  const password = String(b.password ?? "");
  if (!phone) return Response.json({ error: "Enter your mobile number." }, { status: 400 });
  const pp = passwordProblem(password);
  if (pp) return Response.json({ error: pp }, { status: 400 });
  if (!(await checkOtp(phone, "reset", code))) return Response.json({ error: "That code is wrong or has expired." }, { status: 400 });
  const u = await q1<{ id: string; role: string }>("SELECT id, role FROM users WHERE phone=$1", [phone]);
  if (!u) return Response.json({ error: "That code is wrong or has expired." }, { status: 400 });
  await q("UPDATE users SET password_hash=$2 WHERE id=$1", [u.id, await hashSecret(password)]);
  await audit({ sub: u.id, role: u.role as "trader" }, "auth.password_reset");
  return Response.json({ ok: true });
}

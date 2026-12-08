import { audit, requireApi } from "@/server/auth";
import { hashSecret, verifySecret } from "@/server/crypto";
import { q, q1 } from "@/server/db";
import { readJson } from "@/server/validate";

/** 4-digit PIN for USSD and quick confirmations. Requires the account password. */
export async function POST(req: Request) {
  const s = await requireApi(["trader"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const pin = String(b.pin ?? "");
  if (!/^\d{4}$/.test(pin) || /^(\d)\1{3}$/.test(pin) || ["1234", "4321", "0123"].includes(pin)) {
    return Response.json({ error: "Choose 4 digits that aren't easy to guess (not 1234 or 1111)." }, { status: 400 });
  }
  const u = await q1<{ password_hash: string | null; is_demo: boolean }>("SELECT password_hash, is_demo FROM users WHERE id=$1", [s.sub]);
  if (!u!.is_demo && !(await verifySecret(String(b.password ?? ""), u!.password_hash))) {
    return Response.json({ error: "Your password is not correct." }, { status: 401 });
  }
  await q("UPDATE users SET pin_hash=$2 WHERE id=$1", [s.sub, await hashSecret(pin)]);
  await audit(s, "auth.pin_set");
  return Response.json({ ok: true });
}

import { normalizePhone } from "@/lib/format";
import { clientIp, hit, limited } from "@/server/auth";
import { q1 } from "@/server/db";
import { issueOtp } from "@/server/otp";
import { readJson } from "@/server/validate";

export async function POST(req: Request) {
  const b = await readJson(req);
  const phone = normalizePhone(String(b.phone ?? ""));
  const purpose = b.purpose === "reset" ? "reset" : "register";
  if (!phone) return Response.json({ error: "Enter a Zambian mobile number, e.g. 097 123 4567." }, { status: 400 });
  const key = `otp:${await clientIp()}`;
  if (limited(key, 8)) return Response.json({ error: "Too many requests. Please wait a few minutes." }, { status: 429 });
  hit(key);

  const exists = await q1("SELECT 1 FROM users WHERE phone=$1", [phone]);
  if (purpose === "register" && exists) return Response.json({ error: "This number already has a Kalata account. Try signing in." }, { status: 409 });
  if (purpose === "reset" && !exists) {
    // Don't reveal whether an account exists.
    return Response.json({ ok: true, simulated: true });
  }
  const r = await issueOtp(phone, purpose);
  if (!r.ok) return Response.json({ error: r.error }, { status: 429 });
  return Response.json({ ok: true, simulated: true, demoCode: r.demoCode });
}

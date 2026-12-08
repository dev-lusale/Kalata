import "server-only";
import { keyedHash, otpCode, uuid } from "./crypto";
import { q, q1 } from "./db";
import { sendSms } from "./integrations";

/** Demo mode shows the code on screen because the SMS gateway is simulated. */
export const showDemoOtp = () => process.env.SHOW_DEMO_OTP !== "false";

export async function issueOtp(phone: string, purpose: "register" | "reset") {
  const recent = await q1<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM otp_codes WHERE phone=$1 AND created_at > now() - interval '15 minutes'",
    [phone],
  );
  if ((recent?.n ?? 0) >= 5) return { ok: false as const, error: "Too many codes requested. Please wait 15 minutes." };
  const code = otpCode();
  await q("INSERT INTO otp_codes(id, phone, purpose, code_hash, expires_at) VALUES ($1,$2,$3,$4, now() + interval '10 minutes')", [
    uuid(), phone, purpose, keyedHash(`${phone}:${code}`),
  ]);
  await sendSms(phone, `Your Kalata code is ${code}. It expires in 10 minutes. Never share it.`);
  return { ok: true as const, demoCode: showDemoOtp() ? code : undefined };
}

export async function checkOtp(phone: string, purpose: "register" | "reset", code: string): Promise<boolean> {
  const row = await q1<{ id: string; code_hash: string; attempts: number }>(
    `SELECT id, code_hash, attempts FROM otp_codes
      WHERE phone=$1 AND purpose=$2 AND used_at IS NULL AND expires_at > now()
      ORDER BY created_at DESC LIMIT 1`,
    [phone, purpose],
  );
  if (!row || row.attempts >= 5) return false;
  if (row.code_hash !== keyedHash(`${phone}:${code}`)) {
    await q("UPDATE otp_codes SET attempts = attempts + 1 WHERE id=$1", [row.id]);
    return false;
  }
  await q("UPDATE otp_codes SET used_at = now() WHERE id=$1", [row.id]);
  return true;
}

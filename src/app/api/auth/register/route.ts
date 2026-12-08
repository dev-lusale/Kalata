import { audit, createSession } from "@/server/auth";
import { hashSecret, keyedHash, uuid } from "@/server/crypto";
import { q1, tx } from "@/server/db";
import { checkOtp } from "@/server/otp";
import { readJson, validateRegistration } from "@/server/validate";

export async function POST(req: Request) {
  const { v, e } = validateRegistration(await readJson(req));
  if (Object.keys(e).length) return Response.json({ error: "Please check the highlighted fields.", errors: e }, { status: 422 });

  const nrcHash = keyedHash(`nrc:${v.nrc}`);
  const clash = await q1<{ phone: string; username: string; nrc_hash: string }>(
    "SELECT phone, username, nrc_hash FROM users WHERE phone=$1 OR username=$2 OR nrc_hash=$3 LIMIT 1",
    [v.phone, v.username, nrcHash],
  );
  if (clash) {
    const errors: Record<string, string> = {};
    if (clash.phone === v.phone) errors.phone = "This number already has an account.";
    if (clash.username === v.username) errors.username = "That username is taken.";
    if (clash.nrc_hash === nrcHash) errors.nrc = "This NRC is already registered.";
    return Response.json({ error: "Some details are already in use.", errors }, { status: 409 });
  }
  if (!(await checkOtp(v.phone!, "register", v.otp))) {
    return Response.json({ error: "That code is wrong or has expired.", errors: { otp: "Wrong or expired code — request a new one." } }, { status: 400 });
  }

  const id = uuid();
  const passwordHash = await hashSecret(v.password);
  const masked = `******/**/${v.nrc.slice(-1)}`;
  await tx(async (t) => {
    await t(
      `INSERT INTO users(id, role, first_name, last_name, username, phone, email, date_of_birth, nrc_masked, nrc_hash, password_hash, phone_verified)
       VALUES ($1,'trader',$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE)`,
      [id, v.firstName, v.lastName, v.username, v.phone, v.email || null, v.dob, masked, nrcHash, passwordHash],
    );
    await t("INSERT INTO businesses(id, user_id, name, category, location, province) VALUES ($1,$2,$3,$4,$5,$6)", [
      uuid(), id, v.businessName, v.category, v.location, v.province,
    ]);
    await t("INSERT INTO tax_pots(user_id) VALUES ($1)", [id]);
  });
  await createSession({ sub: id, role: "trader", name: v.firstName });
  await audit({ sub: id, role: "trader" }, "auth.register");
  return Response.json({ ok: true });
}

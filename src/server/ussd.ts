import "server-only";
import { CATEGORIES, PROVINCES } from "@/lib/constants";
import { normalizePhone } from "@/lib/format";
import { audit, clearHits, hit, limited } from "./auth";
import { hashSecret, keyedHash, reference, uuid, verifySecret } from "./crypto";
import { q, q1, tx } from "./db";
import { collectMobileMoney } from "./integrations";
import { computeScore, recommendations } from "./score";
import { potSummary, transactions } from "./trader";

/**
 * USSD menu, written for the common gateway format (e.g. Africa's Talking):
 * input `text` is every answer so far joined by "*"; reply starts with
 * "CON " (expect more input) or "END " (close session).
 * Feature-phone friendly: short lines, numbered choices, ≤ 160 chars where possible.
 */
const K = (n: number) => `K${n.toLocaleString("en-ZM", { maximumFractionDigits: 2 })}`;
const MAIN = "CON Welcome to KALATA\n1. Register\n2. Check Tax Pot\n3. Save for Tax\n4. View Contributions\n5. Check Compliance Score\n6. Get Help";

type User = { id: string; first_name: string; pin_hash: string | null; role: string; status: string };

async function pinOk(u: User, pin: string, phone: string): Promise<string | null> {
  const key = `ussd-pin:${phone}`;
  if (limited(key, 3)) return "END Too many wrong PINs. Try again in 15 minutes.";
  if (!u.pin_hash) return "END Set your 4-digit PIN in the Kalata app (Profile) first.";
  if (!(await verifySecret(pin, u.pin_hash))) {
    hit(key);
    return "END Wrong PIN. Please try again.";
  }
  clearHits(key);
  return null;
}

export async function ussd(phoneRaw: string, text: string): Promise<string> {
  const phone = normalizePhone(phoneRaw);
  if (!phone) return "END Sorry, this number can't use Kalata.";
  const parts = text === "" ? [] : text.split("*");
  const u = await q1<User>("SELECT id, first_name, pin_hash, role, status FROM users WHERE phone=$1", [phone]);

  if (parts.length === 0) return MAIN;
  const [choice, ...rest] = parts;

  if (choice === "6") {
    return "END Kalata helps you save for tax little by little.\nSave daily, pay ZRA from your Tax Pot, build your score.\nHelp: visit the Kalata app or your market agent.";
  }

  if (choice === "1") {
    if (u) return "END You already have a Kalata account. Dial again and choose 2 to check your Tax Pot.";
    const [name, business, nrc, cat, prov, pin, pin2] = rest;
    if (name === undefined) return "CON Enter your first and last name:";
    if (name.trim().split(/\s+/).length < 2) return "END Please enter both first and last name. Dial again to restart.";
    if (business === undefined) return "CON Enter your business name:";
    if (nrc === undefined) return "CON Enter your NRC number\n(e.g. 123456/78/1):";
    if (!/^\d{6}\/\d{2}\/\d$/.test(nrc.replace(/\s/g, ""))) return "END NRC format should be 123456/78/1. Dial again to restart.";
    if (cat === undefined) return `CON Business type:\n${CATEGORIES.slice(0, 9).map((c, i) => `${i + 1}. ${c.split(" ")[0]}`).join("\n")}`;
    const category = CATEGORIES[Number(cat) - 1];
    if (!category) return "END Invalid choice. Dial again to restart.";
    if (prov === undefined) return `CON Province:\n${PROVINCES.slice(0, 9).map((p, i) => `${i + 1}. ${p}`).join("\n")}`;
    const province = PROVINCES[Number(prov) - 1];
    if (!province) return "END Invalid choice. Dial again to restart.";
    if (pin === undefined) return "CON Create a 4-digit PIN:";
    if (!/^\d{4}$/.test(pin) || /^(\d)\1{3}$/.test(pin) || pin === "1234") return "END Choose a PIN that isn't easy to guess. Dial again to restart.";
    if (pin2 === undefined) return "CON Confirm your PIN:";
    if (pin2 !== pin) return "END PINs did not match. Dial again to restart.";
    const nrcClean = nrc.replace(/\s/g, "");
    const nrcHash = keyedHash(`nrc:${nrcClean}`);
    if (await q1("SELECT 1 FROM users WHERE nrc_hash=$1", [nrcHash])) return "END This NRC is already registered. Contact support.";
    const [first, ...lastParts] = name.trim().split(/\s+/);
    const id = uuid();
    const pinHash = await hashSecret(pin);
    await tx(async (t) => {
      await t(
        `INSERT INTO users(id, role, first_name, last_name, phone, nrc_masked, nrc_hash, pin_hash, phone_verified) VALUES ($1,'trader',$2,$3,$4,$5,$6,$7,TRUE)`,
        [id, first.slice(0, 50), lastParts.join(" ").slice(0, 50), phone, `******/**/${nrcClean.slice(-1)}`, nrcHash, pinHash],
      );
      await t("INSERT INTO businesses(id, user_id, name, category, location, province) VALUES ($1,$2,$3,$4,$5,$6)", [uuid(), id, business.slice(0, 80), category, province, province]);
      await t("INSERT INTO tax_pots(user_id) VALUES ($1)", [id]);
    });
    await audit({ sub: id, role: "trader" }, "auth.register_ussd");
    return `END Welcome to Kalata, ${first}!\nYour account is ready. Dial again and choose 3 to start saving for tax.`;
  }

  if (!u || u.role !== "trader" || u.status !== "active") return "END No Kalata account for this number. Dial again and choose 1 to register.";

  if (choice === "2" || choice === "4" || choice === "5") {
    const [pin] = rest;
    if (pin === undefined) return "CON Enter your 4-digit PIN:";
    const bad = await pinOk(u, pin, phone);
    if (bad) return bad;
    if (choice === "2") {
      const p = await potSummary(u.id);
      return `END Tax Pot: ${K(p.balance)}\nSaved this month: ${K(p.savedThisMonth)}\nEst. tax/month: ${p.estBasis === "none" ? "n/a" : K(p.estMonthlyTax)} (estimate only)\nTax confirmed this year: ${K(p.confirmedTaxThisYear)}`;
    }
    if (choice === "4") {
      const items = (await transactions(u.id, 5, "contribution")).filter((t) => t.status === "confirmed");
      if (!items.length) return "END No contributions yet. Choose 3 to save for tax.";
      return `END Last contributions:\n${items.map((t) => `${t.created_at.slice(5, 10)} ${K(t.amount)}`).join("\n")}`;
    }
    const s = await computeScore(u.id);
    const tip = recommendations(s)[0];
    return `END Compliance score: ${s.score}/100 (${s.band})${tip ? `\nTip: ${tip.slice(0, 90)}` : ""}\nScore does not guarantee a loan.`;
  }

  if (choice === "3") {
    const [amt, pin, ok] = rest;
    if (amt === undefined) return "CON Enter amount to save (K):";
    const amount = Number(amt);
    if (!(amount >= 1 && amount <= 10000)) return "END Enter an amount between K1 and K10,000. Dial again.";
    if (pin === undefined) return "CON Enter your 4-digit PIN:";
    const bad = await pinOk(u, pin, phone);
    if (bad) return bad;
    if (ok === undefined) return `CON Save ${K(amount)} to your Tax Pot from mobile money?\n1. Confirm\n2. Cancel`;
    if (ok !== "1") return "END Cancelled. Nothing was taken.";
    const id = uuid();
    const ref = reference("SAV");
    await q(`INSERT INTO transactions(id, user_id, type, amount, channel, provider, status, reference) VALUES ($1,$2,'contribution',$3,'ussd','mobile_money_sim','pending',$4)`, [id, u.id, amount, ref]);
    const r = await collectMobileMoney({ phone, amount, narration: "Kalata Tax Pot" });
    await q("UPDATE transactions SET status=$2, external_ref=$3, confirmed_at=CASE WHEN $2='confirmed' THEN now() END WHERE id=$1", [id, r.status, r.providerRef]);
    await audit({ sub: u.id, role: "trader" }, "taxpot.contribution", ref, { amount, channel: "ussd", simulated: true });
    if (r.status !== "confirmed") return "END Payment failed. Nothing was taken.";
    const p = await potSummary(u.id);
    return `END Saved ${K(amount)}. Ref ${ref}\nTax Pot: ${K(p.balance)}\n(Simulated payment)`;
  }

  return "END Invalid choice. Dial again.";
}

import "server-only";
import { num, q, q1 } from "./db";

export async function getSetting(key: string, fallback = ""): Promise<string> {
  return (await q1<{ value: string }>("SELECT value FROM settings WHERE key=$1", [key]))?.value ?? fallback;
}

export type PotSummary = {
  balance: number;
  savedThisMonth: number;
  savedToday: number;
  dailyAmount: number;
  monthlyTarget: number;
  confirmedTaxThisYear: number;
  pendingTax: number;
  estMonthlyTax: number;
  estBasis: "records" | "own_estimate" | "none";
  estRate: number;
  estLabel: string;
  turnover30: number;
  verifiedTurnover30: number;
  streak: number;
  remindersEnabled: boolean;
  reminderTime: string;
  estMonthlyTurnover: number | null;
};

/** Tax Pot = confirmed contributions − confirmed/pending tax payments − withdrawals. */
export async function potSummary(userId: string): Promise<PotSummary> {
  const [a] = await q<Record<string, unknown>>(
    `SELECT
      COALESCE(SUM(CASE WHEN type='contribution' AND status='confirmed' THEN amount END),0)
        - COALESCE(SUM(CASE WHEN type='tax_payment' AND status IN ('confirmed','pending') THEN amount END),0)
        - COALESCE(SUM(CASE WHEN type='withdrawal' AND status='confirmed' THEN amount END),0) AS balance,
      COALESCE(SUM(CASE WHEN type='contribution' AND status='confirmed' AND date_trunc('month',created_at)=date_trunc('month',now()) THEN amount END),0) AS saved_month,
      COALESCE(SUM(CASE WHEN type='contribution' AND status='confirmed' AND created_at::date=now()::date THEN amount END),0) AS saved_today,
      COALESCE(SUM(CASE WHEN type='tax_payment' AND status='confirmed' AND date_trunc('year',confirmed_at)=date_trunc('year',now()) THEN amount END),0) AS tax_year,
      COALESCE(SUM(CASE WHEN type='tax_payment' AND status='pending' THEN amount END),0) AS tax_pending
     FROM transactions WHERE user_id=$1`,
    [userId],
  );
  const pot = await q1<Record<string, unknown>>("SELECT * FROM tax_pots WHERE user_id=$1", [userId]);
  const [act] = await q<Record<string, unknown>>(
    `SELECT COALESCE(SUM(sales),0) AS t, COALESCE(SUM(CASE WHEN verified THEN sales END),0) AS v
       FROM business_activity WHERE user_id=$1 AND day > now()::date - 30`,
    [userId],
  );
  const days = await q<{ d: string }>(
    `SELECT DISTINCT created_at::date::text AS d FROM transactions
      WHERE user_id=$1 AND type='contribution' AND status='confirmed' AND created_at > now() - interval '60 days' ORDER BY d DESC`,
    [userId],
  );
  // Saving streak: consecutive days (allowing today to be missing so far).
  let streak = 0;
  const set = new Set(days.map((x) => x.d));
  const cur = new Date();
  if (!set.has(cur.toISOString().slice(0, 10))) cur.setUTCDate(cur.getUTCDate() - 1);
  while (set.has(cur.toISOString().slice(0, 10))) {
    streak++;
    cur.setUTCDate(cur.getUTCDate() - 1);
  }

  const rate = Number(await getSetting("est_tax_rate", "0.05")) || 0;
  const own = pot?.est_monthly_turnover != null ? num(pot.est_monthly_turnover) : null;
  const turnover30 = num(act?.t);
  const basis: PotSummary["estBasis"] = turnover30 > 0 ? "records" : own ? "own_estimate" : "none";
  const estMonthlyTax = Math.round((basis === "records" ? turnover30 : basis === "own_estimate" ? own! : 0) * rate);

  return {
    balance: Math.max(0, num(a.balance)),
    savedThisMonth: num(a.saved_month),
    savedToday: num(a.saved_today),
    dailyAmount: num(pot?.daily_amount ?? 10),
    monthlyTarget: num(pot?.monthly_target ?? 300),
    confirmedTaxThisYear: num(a.tax_year),
    pendingTax: num(a.tax_pending),
    estMonthlyTax,
    estBasis: basis,
    estRate: rate,
    estLabel: await getSetting("est_tax_label", "Estimate only."),
    turnover30,
    verifiedTurnover30: num(act?.v),
    streak,
    remindersEnabled: !!(pot?.reminders_enabled ?? true),
    reminderTime: String(pot?.reminder_time ?? "18:00"),
    estMonthlyTurnover: own,
  };
}

export type Tx = {
  id: string;
  type: "contribution" | "tax_payment" | "withdrawal";
  amount: number;
  channel: string;
  provider: string;
  status: string;
  reference: string;
  external_ref: string | null;
  tax_period: string | null;
  is_simulated: boolean;
  created_at: string;
  confirmed_at: string | null;
};

export async function transactions(userId: string, limit = 50, type?: string, days = 3650): Promise<Tx[]> {
  return q<Tx>(
    `SELECT id, type, amount::float AS amount, channel, provider, status, reference, external_ref, tax_period, is_simulated,
            created_at::text, confirmed_at::text
       FROM transactions WHERE user_id=$1 AND created_at > now() - ($3 || ' days')::interval ${type ? "AND type=$4" : ""}
      ORDER BY created_at DESC LIMIT $2`,
    type ? [userId, limit, String(days), type] : [userId, limit, String(days)],
  );
}

/** Daily savings for the last N days (for charts). */
export async function dailySavings(userId: string, days = 14) {
  return q<{ d: string; amount: number }>(
    `SELECT to_char(g::date,'YYYY-MM-DD') AS d,
            COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.user_id=$1 AND t.type='contribution' AND t.status='confirmed' AND t.created_at::date=g::date),0)::float AS amount
       FROM generate_series(now()::date - ($2::int - 1), now()::date, interval '1 day') g ORDER BY g`,
    [userId, days],
  );
}

export async function monthlySavings(userId: string, months = 6) {
  return q<{ m: string; saved: number; tax: number }>(
    `SELECT to_char(g,'YYYY-MM') AS m,
       COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.user_id=$1 AND t.type='contribution' AND t.status='confirmed' AND date_trunc('month',t.created_at)=g),0)::float AS saved,
       COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.user_id=$1 AND t.type='tax_payment' AND t.status='confirmed' AND date_trunc('month',t.confirmed_at)=g),0)::float AS tax
     FROM generate_series(date_trunc('month', now()) - (($2::int - 1) || ' months')::interval, date_trunc('month', now()), interval '1 month') g ORDER BY g`,
    [userId, months],
  );
}

export async function profile(userId: string) {
  return q1<{
    id: string; first_name: string; last_name: string; username: string | null; phone: string; email: string | null;
    date_of_birth: string | null; nrc_masked: string | null; phone_verified: boolean; is_demo: boolean; has_pin: boolean;
    business_name: string | null; category: string | null; location: string | null; province: string | null; created_at: string;
  }>(
    `SELECT u.id, u.first_name, u.last_name, u.username, u.phone, u.email, u.date_of_birth::text, u.nrc_masked, u.phone_verified, u.is_demo,
            (u.pin_hash IS NOT NULL) AS has_pin, b.name AS business_name, b.category, b.location, b.province, u.created_at::text
       FROM users u LEFT JOIN businesses b ON b.user_id=u.id WHERE u.id=$1`,
    [userId],
  );
}

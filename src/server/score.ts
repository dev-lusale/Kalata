import "server-only";
import { num, q } from "./db";

/**
 * Kalata Compliance Score (0–100). Transparent, rules-based, explainable.
 *
 *  Factor                         Weight  Measures (look-back)
 *  Confirmed tax payments           30    months with a CONFIRMED tax payment (last 6 months)
 *  Verified business activity       25    days with verified sales records (last 30 days)
 *  Savings consistency              20    days with a confirmed Tax Pot contribution (last 30 days)
 *  Record completeness              15    profile completeness + any recorded activity
 *  Length of verified activity      10    months since first verified record (cap 12)
 *
 * Voluntary savings are NOT treated as proof of tax compliance — they only show saving
 * discipline. The score never guarantees a loan.
 */
export type Factor = { key: string; label: string; weight: number; points: number; detail: string; tip: string };
export type ScoreResult = { score: number; band: "Building" | "Fair" | "Good" | "Strong"; factors: Factor[] };

export function band(score: number): ScoreResult["band"] {
  return score >= 80 ? "Strong" : score >= 60 ? "Good" : score >= 40 ? "Fair" : "Building";
}

type Agg = {
  tax_months: number;
  verified_days: number;
  saving_days: number;
  any_activity: number;
  first_verified: string | null;
  has_business: number;
  phone_verified: boolean;
  has_email: boolean;
  has_nrc: boolean;
  has_dob: boolean;
};

export async function computeScore(userId: string, asOf: Date = new Date()): Promise<ScoreResult> {
  const at = asOf.toISOString();
  const [a] = await q<Agg>(
    `SELECT
       (SELECT COUNT(DISTINCT tax_period) FROM transactions
          WHERE user_id=$1 AND type='tax_payment' AND status='confirmed'
            AND confirmed_at <= $2::timestamptz AND confirmed_at > $2::timestamptz - interval '6 months')::int AS tax_months,
       (SELECT COUNT(DISTINCT day) FROM business_activity
          WHERE user_id=$1 AND verified AND day <= $2::date AND day > $2::date - 30)::int AS verified_days,
       (SELECT COUNT(DISTINCT created_at::date) FROM transactions
          WHERE user_id=$1 AND type='contribution' AND status='confirmed'
            AND created_at <= $2::timestamptz AND created_at > $2::timestamptz - interval '30 days')::int AS saving_days,
       (SELECT COUNT(*) FROM business_activity WHERE user_id=$1 AND day <= $2::date)::int AS any_activity,
       (SELECT MIN(day)::text FROM business_activity WHERE user_id=$1 AND verified AND day <= $2::date) AS first_verified,
       (SELECT COUNT(*) FROM businesses WHERE user_id=$1)::int AS has_business,
       u.phone_verified, (u.email IS NOT NULL AND u.email <> '') AS has_email,
       (u.nrc_hash IS NOT NULL) AS has_nrc, (u.date_of_birth IS NOT NULL) AS has_dob
     FROM users u WHERE u.id=$1`,
    [userId, at],
  );
  if (!a) return { score: 0, band: "Building", factors: [] };

  const monthsActive = a.first_verified ? Math.max(0, (asOf.getTime() - new Date(a.first_verified).getTime()) / (30 * 86400000)) : 0;
  const completeness = [a.has_business > 0, a.phone_verified, a.has_nrc, a.has_dob, a.has_email, a.any_activity > 0].filter(Boolean).length / 6;

  const f = (key: string, label: string, weight: number, ratio: number, detail: string, tip: string): Factor => ({
    key, label, weight, points: Math.round(weight * Math.max(0, Math.min(1, ratio))), detail, tip,
  });

  const factors: Factor[] = [
    f("tax", "Confirmed tax payments", 30, num(a.tax_months) / 6, `${a.tax_months} of the last 6 months have a ZRA-confirmed payment`,
      "Pay your tax from your Tax Pot each month. Only payments confirmed by ZRA count here."),
    f("activity", "Verified business activity", 25, num(a.verified_days) / 30, `${a.verified_days} of the last 30 days have verified sales records`,
      "Receive customer payments by mobile money so your sales are recorded and verified."),
    f("savings", "Savings consistency", 20, num(a.saving_days) / 30, `You saved on ${a.saving_days} of the last 30 days`,
      "Save a small amount every trading day — even K5 builds the habit."),
    f("records", "Record completeness", 15, completeness, `Profile ${Math.round(completeness * 100)}% complete`,
      "Complete your business profile, verify your phone and add your NRC details."),
    f("history", "Length of verified activity", 10, monthsActive / 12, monthsActive >= 1 ? `${Math.floor(monthsActive)} month(s) of verified history` : "Less than a month of verified history",
      "Keep trading through Kalata — history grows month by month."),
  ];
  const score = factors.reduce((s, x) => s + x.points, 0);
  return { score, band: band(score), factors };
}

/** Recommendations, weakest factors first. */
export function recommendations(r: ScoreResult): string[] {
  return [...r.factors]
    .sort((x, y) => x.points / x.weight - y.points / y.weight)
    .filter((x) => x.points < x.weight)
    .slice(0, 3)
    .map((x) => x.tip);
}

/** Score recomputed at the end of each of the last `weeks` weeks (for the history chart). */
export async function weeklyScores(userId: string, weeks = 8) {
  const now = Date.now();
  return Promise.all(
    Array.from({ length: weeks }, (_, i) => {
      const d = new Date(now - (weeks - 1 - i) * 7 * 86400000);
      return computeScore(userId, d).then((r) => ({ iso: d.toISOString(), value: r.score }));
    }),
  );
}

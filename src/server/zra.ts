import "server-only";
import { num, q } from "./db";
import { getSetting } from "./trader";

export async function zraOverview() {
  const rate = Number(await getSetting("est_tax_rate", "0.05")) || 0;
  const [k] = await q<Record<string, unknown>>(
    `SELECT
      (SELECT COUNT(*) FROM users WHERE role='trader')::int AS registered,
      (SELECT COUNT(DISTINCT u.id) FROM users u WHERE u.role='trader' AND (
          EXISTS (SELECT 1 FROM transactions t WHERE t.user_id=u.id AND t.status='confirmed' AND t.created_at > now() - interval '30 days') OR
          EXISTS (SELECT 1 FROM business_activity a WHERE a.user_id=u.id AND a.day > now()::date - 30)))::int AS active,
      (SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type='tax_payment' AND status='confirmed' AND date_trunc('year',confirmed_at)=date_trunc('year',now()))::float AS revenue_ytd,
      (SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type='tax_payment' AND status='confirmed' AND confirmed_at > now() - interval '30 days')::float AS revenue_30,
      (SELECT COUNT(*) FROM transactions WHERE type='tax_payment' AND status='pending')::int AS pending_n,
      (SELECT COALESCE(SUM(amount),0) FROM transactions WHERE type='tax_payment' AND status='pending')::float AS pending_amt,
      (SELECT COALESCE(SUM(sales),0) FROM business_activity WHERE day > now()::date - 30)::float AS turnover_30,
      (SELECT COALESCE(SUM(CASE WHEN type='contribution' AND status='confirmed' THEN amount WHEN type IN ('tax_payment','withdrawal') AND status IN ('confirmed','pending') THEN -amount END),0) FROM transactions)::float AS pots,
      (SELECT COUNT(DISTINCT user_id) FROM transactions WHERE type='tax_payment' AND status='confirmed' AND confirmed_at > now() - interval '35 days')::int AS payers_month`,
  );
  return {
    registered: num(k.registered),
    active: num(k.active),
    revenueYtd: num(k.revenue_ytd),
    revenue30: num(k.revenue_30),
    pendingN: num(k.pending_n),
    pendingAmt: num(k.pending_amt),
    estObligation30: Math.round(num(k.turnover_30) * rate),
    pots: num(k.pots),
    payersMonth: num(k.payers_month),
    rate,
  };
}

export async function monthlyTrend(months = 6) {
  return q<{ m: string; revenue: number; payers: number; registrations: number }>(
    `SELECT to_char(g,'YYYY-MM') AS m,
       COALESCE((SELECT SUM(amount) FROM transactions t WHERE t.type='tax_payment' AND t.status='confirmed' AND date_trunc('month',t.confirmed_at)=g),0)::float AS revenue,
       (SELECT COUNT(DISTINCT user_id) FROM transactions t WHERE t.type='tax_payment' AND t.status='confirmed' AND date_trunc('month',t.confirmed_at)=g)::int AS payers,
       (SELECT COUNT(*) FROM users u WHERE u.role='trader' AND date_trunc('month',u.created_at)=g)::int AS registrations
     FROM generate_series(date_trunc('month', now()) - (($1::int - 1) || ' months')::interval, date_trunc('month', now()), interval '1 month') g ORDER BY g`,
    [months],
  );
}

export async function breakdown(by: "province" | "category") {
  const col = by === "province" ? "b.province" : "b.category";
  return q<{ key: string; traders: number; active: number; revenue: number; turnover30: number }>(
    `SELECT ${col} AS key, COUNT(*)::int AS traders,
       COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM business_activity a WHERE a.user_id=b.user_id AND a.day > now()::date - 30))::int AS active,
       COALESCE(SUM((SELECT SUM(amount) FROM transactions t WHERE t.user_id=b.user_id AND t.type='tax_payment' AND t.status='confirmed' AND date_trunc('year',t.confirmed_at)=date_trunc('year',now()))),0)::float AS revenue,
       COALESCE(SUM((SELECT SUM(sales) FROM business_activity a WHERE a.user_id=b.user_id AND a.day > now()::date - 30)),0)::float AS turnover30
     FROM businesses b JOIN users u ON u.id=b.user_id AND u.role='trader'
     GROUP BY ${col} ORDER BY traders DESC`,
  );
}

export async function pendingPayments() {
  return q<{ id: string; reference: string; amount: number; tax_period: string | null; created_at: string; trader: string; business: string; province: string }>(
    `SELECT t.id, t.reference, t.amount::float, t.tax_period, t.created_at::text, u.first_name||' '||u.last_name AS trader, b.name AS business, b.province
       FROM transactions t JOIN users u ON u.id=t.user_id LEFT JOIN businesses b ON b.user_id=u.id
      WHERE t.type='tax_payment' AND t.status='pending' ORDER BY t.created_at LIMIT 50`,
  );
}

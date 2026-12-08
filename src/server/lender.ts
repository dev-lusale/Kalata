import "server-only";
import { q, q1 } from "./db";

export async function lenderOf(userId: string) {
  return q1<{ id: string; name: string; is_demo: boolean }>("SELECT l.id, l.name, l.is_demo FROM users u JOIN lenders l ON l.id=u.lender_id WHERE u.id=$1", [userId]);
}

/** Only traders with an ACTIVE consent for this lender are visible. */
export async function consentedTraders(lenderId: string) {
  return q<{ id: string; name: string; business: string; category: string; province: string; granted_at: string; open_apps: number }>(
    `SELECT u.id, u.first_name||' '||u.last_name AS name, b.name AS business, b.category, b.province, c.granted_at::text,
            (SELECT COUNT(*) FROM loan_applications a WHERE a.trader_id=u.id AND a.lender_id=$1 AND a.status IN ('submitted','under_review'))::int AS open_apps
       FROM consents c JOIN users u ON u.id=c.trader_id LEFT JOIN businesses b ON b.user_id=u.id
      WHERE c.lender_id=$1 AND c.revoked_at IS NULL ORDER BY open_apps DESC, c.granted_at DESC`,
    [lenderId],
  );
}

export async function hasConsent(lenderId: string, traderId: string) {
  return !!(await q1("SELECT 1 FROM consents WHERE lender_id=$1 AND trader_id=$2 AND revoked_at IS NULL", [lenderId, traderId]));
}

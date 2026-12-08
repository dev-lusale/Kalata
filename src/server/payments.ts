import "server-only";
import { q } from "./db";

/** Confirm or reject a pending tax payment (called by ZRA integration or simulated officer action). */
export async function settleTaxPayment(idOrRef: string, decision: "confirm" | "reject", externalRef?: string) {
  const rows = await q<{ id: string; reference: string; user_id: string }>(
    `UPDATE transactions SET status=$2, confirmed_at=CASE WHEN $2='confirmed' THEN now() END, external_ref=COALESCE($3, external_ref)
      WHERE (id::text=$1 OR reference=$1) AND type='tax_payment' AND status='pending' RETURNING id, reference, user_id`,
    [idOrRef, decision === "confirm" ? "confirmed" : "failed", externalRef ?? null],
  );
  return rows[0] ?? null;
}

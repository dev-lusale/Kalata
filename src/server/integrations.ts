import "server-only";
import { reference } from "./crypto";

/**
 * Integration points. Every implementation here is a SIMULATION for the MVP.
 * Kalata has NO live connection to mobile money operators, an SMS gateway, ZRA or any lender.
 * Replace each mock with the real provider client once agreements and credentials exist.
 */

/* ── Mobile money (e.g. MTN MoMo, Airtel Money, Zamtel Kwacha) ───────────── */
export type CollectionRequest = { phone: string; amount: number; narration: string };
export type CollectionResult = { status: "confirmed" | "failed"; providerRef: string; provider: string; simulated: true };

export async function collectMobileMoney(req: CollectionRequest): Promise<CollectionResult> {
  // Real flow: request-to-pay → customer approves on handset → provider webhook confirms.
  if (req.amount <= 0) return { status: "failed", providerRef: "", provider: "mobile_money_sim", simulated: true };
  return { status: "confirmed", providerRef: reference("MM-SIM"), provider: "mobile_money_sim", simulated: true };
}

/* ── SMS / OTP gateway ─────────────────────────────────────────────────────── */
export async function sendSms(phone: string, text: string): Promise<{ delivered: boolean; simulated: true }> {
  // Real flow: call the SMS provider. In the MVP we only log (never the code itself).
  console.info(`[sms-sim] to ${phone.slice(0, 6)}… (${text.length} chars)`);
  return { delivered: true, simulated: true };
}

/* ── ZRA payment & tax verification ────────────────────────────────────────── */
// Real flow: payment submitted with a ZRA payment registration number (PRN); ZRA (or the
// payment aggregator) calls back to POST /api/integrations/zra/callback to confirm.
// Until then the payment stays `pending` and is NOT counted as tax paid.
export const ZRA_CALLBACK_HEADER = "x-kalata-zra-secret";

/* ── Lenders ───────────────────────────────────────────────────────────────── */
// Real flow: lender systems pull consented records via an authenticated API and post
// decisions back. In the MVP, lender staff use the Kalata lender dashboard.

import { timingSafeEqual } from "node:crypto";
import { audit } from "@/server/auth";
import { ZRA_CALLBACK_HEADER } from "@/server/integrations";
import { settleTaxPayment } from "@/server/payments";
import { readJson } from "@/server/validate";

/**
 * Integration point for ZRA (or an authorised payment aggregator) to confirm payments:
 * POST { reference, status: "confirmed"|"failed", zraReference } with header x-kalata-zra-secret.
 * Disabled until ZRA_CALLBACK_SECRET is configured. Not connected to ZRA today.
 */
export async function POST(req: Request) {
  const secret = process.env.ZRA_CALLBACK_SECRET;
  const given = req.headers.get(ZRA_CALLBACK_HEADER) ?? "";
  if (!secret || given.length !== secret.length || !timingSafeEqual(Buffer.from(given), Buffer.from(secret))) {
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }
  const b = await readJson(req);
  const r = await settleTaxPayment(String(b.reference ?? ""), b.status === "confirmed" ? "confirm" : "reject", String(b.zraReference ?? "") || undefined);
  if (!r) return Response.json({ error: "Unknown or already settled reference" }, { status: 404 });
  await audit(null, "zra.callback", r.reference, { status: b.status });
  return Response.json({ ok: true });
}

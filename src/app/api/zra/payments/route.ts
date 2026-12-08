import { audit, requireApi } from "@/server/auth";
import { reference } from "@/server/crypto";
import { settleTaxPayment } from "@/server/payments";
import { readJson } from "@/server/validate";

/** Simulated ZRA confirmation by an authorised officer (demo stand-in for the ZRA callback). */
export async function POST(req: Request) {
  const s = await requireApi(["zra", "admin"]);
  if (s instanceof Response) return s;
  const b = await readJson(req);
  const decision = b.decision === "reject" ? "reject" : "confirm";
  const r = await settleTaxPayment(String(b.id ?? ""), decision, decision === "confirm" ? reference("ZRA-SIM") : undefined);
  if (!r) return Response.json({ error: "Payment not found or already settled." }, { status: 404 });
  await audit(s, decision === "confirm" ? "zra.payment_confirmed" : "zra.payment_rejected", r.reference, { simulated: true });
  return Response.json({ ok: true });
}

import { ussd } from "@/server/ussd";

/**
 * USSD gateway webhook (Africa's Talking-style form POST):
 * sessionId, serviceCode, phoneNumber, text → text/plain "CON …" or "END …".
 * Set USSD_GATEWAY_SECRET and configure the gateway to send it in the
 * "x-ussd-secret" header (or restrict by gateway IP at the edge).
 */
export async function POST(req: Request) {
  const secret = process.env.USSD_GATEWAY_SECRET;
  if (secret && req.headers.get("x-ussd-secret") !== secret) return new Response("END Unauthorised", { status: 401 });
  const form = await req.formData().catch(() => null);
  const phone = String(form?.get("phoneNumber") ?? "");
  const text = String(form?.get("text") ?? "");
  const reply = await ussd(phone, text.slice(0, 400));
  return new Response(reply, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

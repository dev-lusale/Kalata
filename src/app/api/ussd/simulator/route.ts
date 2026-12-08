import { simulatorEnabled } from "@/server/auth";
import { ussd } from "@/server/ussd";
import { readJson } from "@/server/validate";

/** Browser USSD simulator (demo only). Uses exactly the same menu logic as the gateway webhook. */
export async function POST(req: Request) {
  if (!simulatorEnabled()) return Response.json({ error: "Simulator is switched off." }, { status: 403 });
  const b = await readJson(req);
  const reply = await ussd(String(b.phoneNumber ?? ""), String(b.text ?? "").slice(0, 400));
  return Response.json({ reply });
}

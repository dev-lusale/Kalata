import type { Metadata } from "next";
import Link from "next/link";
import { Logo, SimBadge } from "@/components/brand";
import { UssdPhone } from "@/components/ussd-phone";

export const metadata: Metadata = { title: "USSD simulator" };

export default function UssdPage() {
  return (
    <div className="min-h-dvh bg-cream px-5 py-8">
      <div className="mx-auto grid max-w-4xl items-start gap-10 lg:grid-cols-[1fr_22rem]">
        <section>
          <Link href="/"><Logo /></Link>
          <h1 className="mt-6 text-3xl">Kalata on any phone</h1>
          <p className="mt-2 max-w-lg text-muted">Traders with a basic phone use Kalata by dialling a short code — no internet or smartphone needed. This simulator runs the real Kalata USSD menu.</p>
          <div className="mt-3"><SimBadge>Simulator — the short code and mobile network connection are not live yet</SimBadge></div>
          <ol className="mt-6 list-decimal space-y-2 pl-5 text-sm">
            <li>Enter a phone number. Use <strong>0971000000</strong> for the demo trader, or a new number to try <em>1. Register</em>.</li>
            <li>For the demo trader, first set a PIN in the app: <Link href="/" className="underline">sign in as Trader</Link> → Profile → Security PIN.</li>
            <li>Press <strong>Call</strong> to dial, then reply with the number of an option.</li>
          </ol>
          <div className="card mt-6 p-5 text-sm">
            <p className="font-bold">Main menu</p>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-muted">1. Register{"\n"}2. Check Tax Pot{"\n"}3. Save for Tax{"\n"}4. View Contributions{"\n"}5. Check Compliance Score{"\n"}6. Get Help</pre>
            <p className="mt-3 text-xs text-muted">Built for gateways like Africa&apos;s Talking: POST /api/ussd with sessionId, phoneNumber and text.</p>
          </div>
        </section>
        <UssdPhone />
      </div>
    </div>
  );
}

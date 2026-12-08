"use client";

import { useState } from "react";
import { Phone, PhoneOff, Send } from "lucide-react";

export function UssdPhone() {
  const [phone, setPhone] = useState("0971000000");
  const [screen, setScreen] = useState("");
  const [inputs, setInputs] = useState<string[]>([]);
  const [reply, setReply] = useState("");
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);

  async function send(next: string[]) {
    setBusy(true);
    const r = await fetch("/api/ussd/simulator", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phoneNumber: phone, text: next.join("*") }) });
    const d = await r.json().catch(() => ({ reply: "END Network error." }));
    setBusy(false);
    const text = String(d.reply ?? d.error ?? "END Error");
    setScreen(text.replace(/^(CON|END) /, ""));
    setActive(text.startsWith("CON"));
    setInputs(next);
    setReply("");
  }

  return (
    <div className="mx-auto w-full max-w-[20rem] rounded-[2.75rem] bg-ink p-3 shadow-2xl lg:sticky lg:top-8">
      <div className="rounded-[2.2rem] bg-[#cfe3c8] p-4 font-mono text-[#1d2b17]">
        <div className="flex justify-between text-[0.7rem]"><span>NETWORK</span><span>▮▮▮▯ 12:00</span></div>
        <div aria-live="polite" className="mt-4 min-h-56 whitespace-pre-wrap rounded-xl bg-[#e2f0dc] p-3 text-[0.82rem] leading-snug">
          {screen || "Dial *555# to open Kalata\n(code to be assigned)"}
        </div>
        {active && (
          <form onSubmit={(e) => { e.preventDefault(); if (reply) send([...inputs, reply]); }} className="mt-3 flex gap-2">
            <label htmlFor="ussd-reply" className="sr-only">Your reply</label>
            <input id="ussd-reply" autoFocus value={reply} onChange={(e) => setReply(e.target.value)} className="h-11 min-w-0 flex-1 rounded-lg border border-[#9db592] bg-white px-3 font-mono" />
            <button type="submit" disabled={busy || !reply} aria-label="Send" className="grid size-11 place-items-center rounded-lg bg-[#1d2b17] text-white"><Send className="size-4" /></button>
          </form>
        )}
      </div>
      <div className="mt-4 px-3">
        <label htmlFor="sim-phone" className="text-xs text-white/70">Phone number</label>
        <input id="sim-phone" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={active} className="mt-1 h-11 w-full rounded-xl bg-white/10 px-3 text-white outline-none" />
      </div>
      <div className="mt-4 flex justify-center gap-6 pb-3">
        <button type="button" onClick={() => send([])} disabled={busy || active} aria-label="Call *555#" className="grid size-14 place-items-center rounded-full bg-ok text-white disabled:opacity-50"><Phone className="size-6" /></button>
        <button type="button" onClick={() => { setActive(false); setScreen(""); setInputs([]); }} aria-label="Hang up" className="grid size-14 place-items-center rounded-full bg-bad text-white"><PhoneOff className="size-6" /></button>
      </div>
    </div>
  );
}

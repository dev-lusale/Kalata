"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, Eye, EyeOff, Loader2, Lock, Mail, MessageSquareText, Phone } from "lucide-react";
import { CATEGORIES, PROVINCES } from "@/lib/constants";
import { normalizePhone } from "@/lib/format";
import { Alert, AuthShell, FieldError } from "./auth-shell";

type F = {
  firstName: string; lastName: string; email: string; phone: string; username: string;
  businessName: string; category: string; location: string; province: string; nrc: string;
  day: string; month: string; year: string; password: string; otp: string;
};
const empty: F = { firstName: "", lastName: "", email: "", phone: "", username: "", businessName: "", category: "", location: "", province: "", nrc: "", day: "", month: "", year: "", password: "", otp: "" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const STEPS = [
  { big: "Join Us", sub: "Create Free Account", title: "Personal Info", intro: "Tell us who you are. We use your phone number to keep your account safe." },
  { big: "Join Us", sub: "Your Business", title: "Business Details", intro: "This builds your business profile and your compliance score." },
  { big: "Almost", sub: "There!", title: "Secure Account", intro: "Set your password and confirm your phone with a one-time code." },
];

export function RegisterFlow() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<F>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [otpSent, setOtpSent] = useState<{ demoCode?: string } | null>(null);

  const set = (k: keyof F) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setF((v) => ({ ...v, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: "" }));
  };
  const a = (k: string) => ({ "aria-invalid": !!errors[k] || undefined, "aria-describedby": errors[k] ? `${k}-err` : undefined });

  function check(s: number) {
    const e: Record<string, string> = {};
    if (s === 0) {
      if (f.firstName.trim().length < 2) e.firstName = "Enter your first name.";
      if (f.lastName.trim().length < 2) e.lastName = "Enter your last name.";
      if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = "Check the email (or leave it empty).";
      if (!normalizePhone(f.phone)) e.phone = "Enter a Zambian mobile number, e.g. 097 123 4567.";
      if (!/^[a-z0-9._]{3,30}$/.test(f.username.toLowerCase())) e.username = "3–30 letters, numbers, dots or underscores.";
    }
    if (s === 1) {
      if (f.businessName.trim().length < 2) e.businessName = "Enter your business name.";
      if (!f.category) e.category = "Choose a category.";
      if (f.location.trim().length < 2) e.location = "Enter your market or location.";
      if (!f.province) e.province = "Choose your province.";
      if (!/^\d{6}\/\d{2}\/\d$/.test(f.nrc.replace(/\s/g, ""))) e.nrc = "NRC format: 123456/78/1.";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function sendOtp() {
    setError("");
    setBusy(true);
    const res = await fetch("/api/auth/otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: f.phone, purpose: "register" }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      if (res.status === 409) {
        setStep(0);
        setErrors({ phone: data.error });
      }
      return setError(data.error ?? "Couldn't send the code.");
    }
    setOtpSent({ demoCode: data.demoCode });
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const dob = f.year && f.month && f.day ? `${f.year}-${f.month.padStart(2, "0")}-${f.day.padStart(2, "0")}` : "";
    setBusy(true);
    setError("");
    const res = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, dob }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      const errs = (data.errors ?? {}) as Record<string, string>;
      setErrors(errs);
      setError(data.error ?? "Couldn't create the account.");
      const first = Object.keys(errs)[0];
      if (["firstName", "lastName", "email", "phone", "username"].includes(first)) setStep(0);
      else if (["businessName", "category", "location", "province", "nrc"].includes(first)) setStep(1);
      return;
    }
    router.push("/app?welcome=1");
    router.refresh();
  }

  const S = STEPS[step];
  const years = Array.from({ length: 90 }, (_, i) => String(new Date().getFullYear() - 18 - i));

  return (
    <AuthShell
      big={S.big}
      sub={S.sub}
      title={S.title}
      intro={S.intro}
      footer={
        <ol className="flex justify-center gap-2" aria-label={`Step ${step + 1} of 3`}>
          {STEPS.map((_, i) => <li key={i} className={`h-2 rounded-full transition-all ${i === step ? "w-8 bg-ink" : i < step ? "w-2 bg-ink/60" : "w-2 bg-ink/20"}`} />)}
        </ol>
      }
    >
      {step === 0 && (
        <form onSubmit={(e) => { e.preventDefault(); if (check(0)) setStep(1); }} className="space-y-4" noValidate>
          <fieldset>
            <legend className="label">Your Name</legend>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="firstName" className="sr-only">First name</label>
                <input id="firstName" value={f.firstName} onChange={set("firstName")} autoComplete="given-name" placeholder="First Name" className="field" {...a("firstName")} />
                <FieldError id="firstName-err" msg={errors.firstName} />
              </div>
              <div>
                <label htmlFor="lastName" className="sr-only">Last name</label>
                <input id="lastName" value={f.lastName} onChange={set("lastName")} autoComplete="family-name" placeholder="Last Name" className="field" {...a("lastName")} />
                <FieldError id="lastName-err" msg={errors.lastName} />
              </div>
            </div>
          </fieldset>
          <div>
            <label htmlFor="phone" className="label">Phone Number</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold">🇿🇲 +260</span>
              <input id="phone" type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} autoComplete="tel-national" placeholder="97 123 4567" className="field pl-[5.5rem] pr-12" {...a("phone")} />
              <Phone aria-hidden className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-graphite" />
            </div>
            <FieldError id="phone-err" msg={errors.phone} />
          </div>
          <div>
            <label htmlFor="email" className="label">Email Address <span className="font-normal text-muted">(optional)</span></label>
            <div className="relative">
              <input id="email" type="email" value={f.email} onChange={set("email")} autoComplete="email" placeholder="Your Email Address" className="field pr-12" {...a("email")} />
              <Mail aria-hidden className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-graphite" />
            </div>
            <FieldError id="email-err" msg={errors.email} />
          </div>
          <div>
            <label htmlFor="username" className="label">Username</label>
            <div className="relative">
              <input id="username" value={f.username} onChange={set("username")} autoComplete="username" autoCapitalize="none" placeholder="e.g. mwila.groceries" className="field pr-12" {...a("username")} />
              {/^[a-z0-9._]{3,30}$/.test(f.username.toLowerCase()) && <CheckCircle2 aria-hidden className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-ok" />}
            </div>
            <FieldError id="username-err" msg={errors.username} />
          </div>
          <button type="submit" className="btn-gold w-full">Save &amp; Continue</button>
          <Link href="/" className="btn-link w-full">Back to Login</Link>
        </form>
      )}

      {step === 1 && (
        <form onSubmit={(e) => { e.preventDefault(); if (check(1)) setStep(2); }} className="space-y-4" noValidate>
          <div>
            <label htmlFor="businessName" className="label">Business Name</label>
            <input id="businessName" value={f.businessName} onChange={set("businessName")} placeholder="e.g. Mwila's Groceries" className="field" {...a("businessName")} />
            <FieldError id="businessName-err" msg={errors.businessName} />
          </div>
          <div>
            <label htmlFor="category" className="label">Business Category</label>
            <select id="category" value={f.category} onChange={set("category")} className="field appearance-none" {...a("category")}>
              <option value="">Choose a category</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <FieldError id="category-err" msg={errors.category} />
          </div>
          <div className="grid grid-cols-[1fr_9.5rem] gap-3">
            <div>
              <label htmlFor="location" className="label">Market / Location</label>
              <input id="location" value={f.location} onChange={set("location")} placeholder="e.g. Soweto Market" className="field" {...a("location")} />
            </div>
            <div>
              <label htmlFor="province" className="label">Province</label>
              <select id="province" value={f.province} onChange={set("province")} className="field appearance-none px-4" {...a("province")}>
                <option value="">Choose</option>
                {PROVINCES.map((p) => <option key={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <FieldError id="location-err" msg={errors.location || errors.province} />
          <div>
            <label htmlFor="nrc" className="label">NRC Number</label>
            <input id="nrc" value={f.nrc} onChange={set("nrc")} inputMode="numeric" placeholder="123456/78/1" className="field" {...a("nrc")} />
            <p className="mt-1.5 px-2 text-xs text-muted">Used only to verify your identity. Stored protected — staff see only the last digit.</p>
            <FieldError id="nrc-err" msg={errors.nrc} />
          </div>
          <button type="submit" className="btn-gold w-full">Save &amp; Continue</button>
          <button type="button" onClick={() => setStep(0)} className="btn-link w-full">Back</button>
        </form>
      )}

      {step === 2 && (
        <form onSubmit={create} className="space-y-4" noValidate>
          <fieldset>
            <legend className="label">Birthday</legend>
            <div className="grid grid-cols-3 gap-2 rounded-full border border-line bg-white p-1" {...a("dob")}>
              <select aria-label="Day" value={f.day} onChange={set("day")} className="h-10 rounded-full bg-transparent px-3 text-sm outline-none focus:bg-cream">
                <option value="">Day</option>
                {Array.from({ length: 31 }, (_, i) => <option key={i} value={String(i + 1)}>{i + 1}</option>)}
              </select>
              <select aria-label="Month" value={f.month} onChange={set("month")} className="h-10 rounded-full bg-transparent px-3 text-sm outline-none focus:bg-cream">
                <option value="">Month</option>
                {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
              </select>
              <select aria-label="Year" value={f.year} onChange={set("year")} className="h-10 rounded-full bg-transparent px-3 text-sm outline-none focus:bg-cream">
                <option value="">Year</option>
                {years.map((y) => <option key={y}>{y}</option>)}
              </select>
            </div>
            <FieldError id="dob-err" msg={errors.dob} />
          </fieldset>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <div className="relative">
              <input id="password" type={show ? "text" : "password"} value={f.password} onChange={set("password")} autoComplete="new-password" placeholder="At least 8 characters" className="field pr-12" {...a("password")} />
              <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-graphite">
                {show ? <EyeOff className="size-5" /> : f.password ? <Eye className="size-5" /> : <Lock className="size-5" />}
              </button>
            </div>
            <p className="mt-1.5 px-2 text-xs text-muted">Use letters and at least one number.</p>
            <FieldError id="password-err" msg={errors.password} />
          </div>
          <div>
            <p className="label">Phone Number</p>
            <div className="flex h-12 items-center gap-2 rounded-full border border-line bg-cream/60 px-4 text-sm">
              <span>🇿🇲</span>
              <span className="flex-1 font-semibold">{normalizePhone(f.phone) ?? f.phone}</span>
              {otpSent ? <CheckCircle2 className="size-5 text-ok" aria-label="Code sent" /> : null}
            </div>
          </div>
          <div>
            <p className="label">Security Verification</p>
            {!otpSent ? (
              <button type="button" onClick={sendOtp} disabled={busy} className="btn-ghost w-full">
                {busy ? <Loader2 className="size-5 animate-spin" /> : <MessageSquareText className="size-5" />} Send code by SMS
              </button>
            ) : (
              <>
                <label htmlFor="otp" className="sr-only">6-digit code</label>
                <input id="otp" value={f.otp} onChange={set("otp")} inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="Enter 6-digit code" className="field text-center tracking-[0.4em]" {...a("otp")} />
                <FieldError id="otp-err" msg={errors.otp} />
                {otpSent.demoCode && (
                  <div className="mt-2 rounded-2xl bg-info-soft px-4 py-2.5 text-xs text-info">
                    <strong>Simulated SMS</strong> (no live SMS gateway yet): your code is <strong className="tracking-widest">{otpSent.demoCode}</strong>
                  </div>
                )}
                <button type="button" onClick={sendOtp} disabled={busy} className="btn-link w-full text-sm">Send a new code</button>
              </>
            )}
          </div>
          {error && <Alert>{error}</Alert>}
          <button type="submit" disabled={busy || !otpSent} className="btn-gold w-full">
            {busy && otpSent && <Loader2 className="size-5 animate-spin" />} Create Account
          </button>
          <p className="px-2 text-center text-xs text-muted">
            By creating an account you agree to Kalata storing your details to run your account. You decide who else sees your records.
          </p>
          <button type="button" onClick={() => setStep(1)} className="btn-link w-full">Back</button>
          <Link href="/" className="btn-link w-full">Back to Login</Link>
        </form>
      )}
    </AuthShell>
  );
}

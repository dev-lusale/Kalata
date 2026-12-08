import "server-only";
import { normalizePhone } from "@/lib/format";
import { CATEGORIES, PROVINCES } from "@/lib/constants";

export type Errors = Record<string, string>;
const s = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function readJson(req: Request): Promise<Record<string, unknown>> {
  return req.json().then((b) => (b && typeof b === "object" ? (b as Record<string, unknown>) : {})).catch(() => ({}));
}

export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (pw.length > 128) return "Password is too long.";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Use letters and at least one number.";
  return null;
}

export function validateRegistration(b: Record<string, unknown>) {
  const e: Errors = {};
  const v = {
    firstName: s(b.firstName, 50),
    lastName: s(b.lastName, 50),
    email: s(b.email, 120).toLowerCase(),
    phone: normalizePhone(s(b.phone, 20)),
    username: s(b.username, 30).toLowerCase(),
    businessName: s(b.businessName, 80),
    category: s(b.category, 60),
    location: s(b.location, 80),
    province: s(b.province, 30),
    nrc: s(b.nrc, 20).replace(/\s/g, ""),
    dob: s(b.dob, 10),
    password: typeof b.password === "string" ? b.password : "",
    otp: s(b.otp, 6),
  };
  if (v.firstName.length < 2) e.firstName = "Enter your first name.";
  if (v.lastName.length < 2) e.lastName = "Enter your last name.";
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) e.email = "Check the email address (or leave it empty).";
  if (!v.phone) e.phone = "Enter a Zambian mobile number, e.g. 097 123 4567.";
  if (!/^[a-z0-9._]{3,30}$/.test(v.username)) e.username = "3–30 letters, numbers, dots or underscores.";
  if (v.businessName.length < 2) e.businessName = "Enter your business name.";
  if (!CATEGORIES.includes(v.category)) e.category = "Choose a business category.";
  if (v.location.length < 2) e.location = "Enter your market or business location.";
  if (!PROVINCES.includes(v.province)) e.province = "Choose your province.";
  if (!/^\d{6}\/\d{2}\/\d$/.test(v.nrc)) e.nrc = "NRC format: 123456/78/1.";
  const d = new Date(`${v.dob}T12:00:00Z`);
  const age = (Date.now() - d.getTime()) / (365.25 * 86400000);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.dob) || Number.isNaN(d.getTime())) e.dob = "Enter your date of birth.";
  else if (age < 18) e.dob = "You must be 18 or older to open a Kalata account.";
  else if (age > 110) e.dob = "Check the year of birth.";
  const pp = passwordProblem(v.password);
  if (pp) e.password = pp;
  if (!/^\d{6}$/.test(v.otp)) e.otp = "Enter the 6-digit code sent to your phone.";
  return { v, e };
}

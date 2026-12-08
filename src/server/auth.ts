import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { appSecret, uuid } from "./crypto";
import { q, q1 } from "./db";

export type Role = "trader" | "zra" | "lender" | "admin";
export type Session = { sub: string; role: Role; name: string; lenderId?: string | null; demo?: boolean };

const COOKIE = "kalata_session";
const ISSUER = "kalata";

export async function createSession(s: Session, remember = false) {
  const hours = remember ? 24 * 14 : 8;
  const token = await new SignJWT({ role: s.role, name: s.name, lid: s.lenderId ?? null, demo: !!s.demo })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(s.sub)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime(`${hours}h`)
    .sign(appSecret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: hours * 3600,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, appSecret(), { issuer: ISSUER, algorithms: ["HS256"] });
    if (!payload.sub) return null;
    // Make sure the account still exists and is active (embedded demo DB can reset).
    const u = await q1<{ role: Role; status: string }>("SELECT role, status FROM users WHERE id=$1", [payload.sub]);
    if (!u || u.status !== "active") return null;
    return { sub: payload.sub, role: u.role, name: String(payload.name ?? ""), lenderId: (payload.lid as string) ?? null, demo: !!payload.demo };
  } catch {
    return null;
  }
}

export const homeFor = (role: Role) => ({ trader: "/app", zra: "/zra", lender: "/lender", admin: "/admin" })[role];

/** For pages: redirect to login (or the user's own area) when not allowed. */
export async function requirePage(roles: Role[]): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/");
  if (!roles.includes(s.role)) redirect(homeFor(s.role));
  return s;
}

/** For API routes: returns a session or a ready-made error response. */
export async function requireApi(roles: Role[]): Promise<Session | Response> {
  const s = await getSession();
  if (!s) return Response.json({ error: "Please sign in." }, { status: 401 });
  if (!roles.includes(s.role)) return Response.json({ error: "You don't have access to this." }, { status: 403 });
  return s;
}

export async function audit(actor: Pick<Session, "sub" | "role"> | null, action: string, target?: string, meta?: Record<string, unknown>) {
  await q("INSERT INTO audit_log(id, actor_id, actor_role, action, target, meta) VALUES ($1,$2,$3,$4,$5,$6)", [
    uuid(),
    actor?.sub ?? null,
    actor?.role ?? null,
    action,
    target ?? null,
    meta ? JSON.stringify(meta) : null,
  ]);
}

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

/* Best-effort brute-force brake (per instance). */
const hits = new Map<string, { n: number; until: number }>();
export function limited(key: string, max = 5) {
  const h = hits.get(key);
  return !!h && h.until > Date.now() && h.n >= max;
}
export function hit(key: string, minutes = 15) {
  const h = hits.get(key);
  const n = h && h.until > Date.now() ? h.n + 1 : 1;
  hits.set(key, { n, until: Date.now() + minutes * 60000 });
}
export function clearHits(key: string) {
  hits.delete(key);
}

export const demoEnabled = () => process.env.DEMO_LOGIN === "true";
/** The on-screen USSD simulator stays available until a real short code is connected. */
export const simulatorEnabled = () => process.env.USSD_SIMULATOR !== "false";

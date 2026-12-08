import "server-only";
import { createHash, createHmac, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from "node:crypto";

const scryptAsync = (pw: string, salt: Buffer, len: number) =>
  new Promise<Buffer>((res, rej) => scrypt(pw, salt, len, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))));

/** scrypt password/PIN hash: scrypt$<salt>$<hash> */
export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scryptAsync(secret, salt, 32);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifySecret(secret: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const [alg, s, h] = stored.split("$");
  if (alg !== "scrypt" || !s || !h) return false;
  const key = await scryptAsync(secret, Buffer.from(s, "base64url"), 32);
  const want = Buffer.from(h, "base64url");
  return want.length === key.length && timingSafeEqual(want, key);
}

/**
 * App secret for signing sessions and keyed hashes.
 * JWT_SECRET if set; otherwise derived from the (secret) database URL; otherwise
 * a per-process random value (embedded demo mode, where data is per-process anyway).
 */
const g = globalThis as unknown as { __kalataSecret?: Buffer };
export function appSecret(): Buffer {
  if (g.__kalataSecret) return g.__kalataSecret;
  const base = process.env.JWT_SECRET || process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.BLOB_READ_WRITE_TOKEN;
  g.__kalataSecret = base ? createHmac("sha256", base).update("kalata-app-secret-v1").digest() : randomBytes(32);
  return g.__kalataSecret;
}

/** Keyed hash for values we must match but never store raw (e.g. NRC, OTP codes). */
export function keyedHash(value: string): string {
  return createHmac("sha256", appSecret()).update(value).digest("base64url");
}

export const uuid = () => randomUUID();
export const otpCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");
export const reference = (prefix: string) => `${prefix}-${Date.now().toString(36).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`;
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");

import "server-only";
import { SCHEMA_SQL } from "./schema";

/**
 * Database access.
 *  - DATABASE_URL set (e.g. Neon on Vercel): real PostgreSQL via `postgres`.
 *  - No DATABASE_URL: embedded PostgreSQL (PGlite) in memory, seeded with
 *    clearly labelled demo data. Demo data resets whenever the server restarts.
 * Both speak the same SQL, so the app code is identical.
 */
type Row = Record<string, unknown>;
type Runner = {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
  exec(text: string): Promise<void>;
  tx<T>(fn: (q: Runner["query"]) => Promise<T>): Promise<T>;
};

export const dbMode = (): "postgres" | "embedded" => (process.env.DATABASE_URL || process.env.POSTGRES_URL ? "postgres" : "embedded");

async function makePostgres(url: string): Promise<Runner> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, { max: 5, idle_timeout: 20, prepare: false, ssl: url.includes("localhost") ? false : "require" });
  const run = (s: typeof sql) => async <T,>(text: string, params: unknown[] = []) => (await s.unsafe(text, params as never[])) as unknown as T[];
  return {
    query: run(sql),
    exec: async (text) => {
      await sql.unsafe(text);
    },
    tx: async (fn) => (await sql.begin((t) => fn(run(t as unknown as typeof sql)))) as never,
  };
}

async function makeEmbedded(): Promise<Runner> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = await PGlite.create();
  const run = (d: Pick<typeof db, "query">) => async <T,>(text: string, params: unknown[] = []) => (await d.query<T>(text, params)).rows;
  return {
    query: run(db),
    exec: async (text) => {
      await db.exec(text);
    },
    tx: async (fn) => db.transaction((t) => fn(run(t))),
  };
}

const g = globalThis as unknown as { __kalataDb?: Promise<Runner> };

async function init(): Promise<Runner> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  const r = url ? await makePostgres(url) : await makeEmbedded();
  await r.exec(SCHEMA_SQL);
  const { ensureSeed } = await import("./seed");
  await ensureSeed(r.query, r.tx);
  return r;
}

function db(): Promise<Runner> {
  if (!g.__kalataDb) {
    g.__kalataDb = init().catch((err) => {
      g.__kalataDb = undefined;
      throw err;
    });
  }
  return g.__kalataDb;
}

export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await db()).query<T>(text, params);
}

export async function q1<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await q<T>(text, params))[0] ?? null;
}

export async function tx<T>(fn: (query: Runner["query"]) => Promise<T>): Promise<T> {
  return (await db()).tx(fn);
}

export const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

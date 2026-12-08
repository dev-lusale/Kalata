import "server-only";
import { SCHEMA_SQL } from "./schema";

/**
 * Database access.
 *  - DATABASE_URL set (e.g. Neon on Vercel): real PostgreSQL via `postgres`.
 *  - No DATABASE_URL but a Vercel Blob store connected: embedded PostgreSQL
 *    (PGlite) whose snapshot is shared through Blob — see makeShared().
 *  - Neither: embedded PostgreSQL in memory, for local testing only.
 * Both speak the same SQL, so the app code is identical.
 */
type Row = Record<string, unknown>;
type Runner = {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
  exec(text: string): Promise<void>;
  tx<T>(fn: (q: Runner["query"]) => Promise<T>): Promise<T>;
};

export const dbMode = (): "postgres" | "shared" | "embedded" =>
  process.env.DATABASE_URL || process.env.POSTGRES_URL ? "postgres" : process.env.BLOB_READ_WRITE_TOKEN ? "shared" : "embedded";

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

type PG = import("@electric-sql/pglite").PGlite;
const pgRun = (d: Pick<PG, "query">) => async <T,>(text: string, params: unknown[] = []) => (await d.query<T>(text, params)).rows;

async function makeEmbedded(): Promise<Runner> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = await PGlite.create();
  return {
    query: pgRun(db),
    exec: async (text) => {
      await db.exec(text);
    },
    tx: async (fn) => db.transaction((t) => fn(pgRun(t))),
  };
}

/**
 * Shared storage for deployments without PostgreSQL: the embedded database is
 * kept as one snapshot in a private Vercel Blob store, so every server
 * instance sees the same accounts and records.
 *  - Reads re-check the snapshot's ETag (at most every 400 ms) and reload it when it changed.
 *  - Writes upload a new snapshot with `ifMatch`, so two instances can never
 *    overwrite each other: on a conflict the latest snapshot is loaded and the write is retried.
 * Fine for a pilot; connect PostgreSQL (DATABASE_URL) for scale.
 */
async function makeShared(): Promise<Runner> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { get, put } = await import("@vercel/blob");
  const PATH = "kalata/db.tar.gz";
  let pg: PG | null = null;
  let etag: string | null = null;
  let checkedAt = 0;
  let chain: Promise<unknown> = Promise.resolve();

  const serial = <T,>(fn: () => Promise<T>): Promise<T> => {
    const p = chain.then(fn, fn);
    chain = p.catch(() => undefined);
    return p;
  };

  async function open(data?: Blob) {
    const next = await PGlite.create(data ? { loadDataDir: data } : undefined);
    await next.exec(SCHEMA_SQL);
    if (!data) {
      const { ensureSeed } = await import("./seed");
      await ensureSeed(pgRun(next), (fn) => next.transaction((t) => fn(pgRun(t))));
    }
    const old = pg;
    pg = next;
    if (old) await old.close().catch(() => undefined);
  }

  async function sync(force: boolean) {
    if (pg && !force && Date.now() - checkedAt < 400) return;
    const r = await get(PATH, { access: "private", useCache: false, ...(pg && etag && !force ? { ifNoneMatch: etag } : {}) });
    checkedAt = Date.now();
    if (!r) {
      if (!pg || force) {
        await open();
        etag = null;
      }
      return;
    }
    if (r.statusCode === 304) return;
    await open(await new Response(r.stream).blob());
    etag = r.blob.etag;
  }

  async function persist() {
    const file = await pg!.dumpDataDir("gzip");
    const res = await put(PATH, file, {
      access: "private",
      contentType: "application/gzip",
      addRandomSuffix: false,
      ...(etag ? { ifMatch: etag } : {}),
    });
    etag = (res as { etag?: string }).etag ?? null;
    checkedAt = Date.now();
  }

  const isRead = (text: string) => /^\s*select\b/i.test(text) || (/^\s*with\b/i.test(text) && !/\b(insert|update|delete)\b/i.test(text));

  async function run<T>(write: boolean, fn: (db: PG) => Promise<T>): Promise<T> {
    return serial(async () => {
      for (let attempt = 0; ; attempt++) {
        await sync(attempt > 0);
        const out = await fn(pg!);
        if (!write) return out;
        try {
          await persist();
          return out;
        } catch (err) {
          if (attempt >= 3) {
            await sync(true).catch(() => undefined); // drop the unsaved local change
            throw err;
          }
          await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
        }
      }
    });
  }

  await serial(() => sync(true));
  return {
    query: <T,>(text: string, params: unknown[] = []) => run(!isRead(text), (d) => pgRun(d)<T>(text, params)),
    exec: async (text) => {
      await run(true, (d) => d.exec(text));
    },
    tx: (fn) => run(true, (d) => d.transaction((t) => fn(pgRun(t)))),
  };
}

const g = globalThis as unknown as { __kalataDb?: Promise<Runner> };

async function init(): Promise<Runner> {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url && process.env.BLOB_READ_WRITE_TOKEN) return makeShared(); // schema + seed handled inside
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

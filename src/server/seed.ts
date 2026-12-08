import "server-only";
import { randomUUID } from "node:crypto";

/**
 * Demo data. Every record is flagged is_demo / is_simulated and the UI labels it.
 * Names, phone numbers and amounts are invented. Lenders are fictional ("Demo …").
 * Demo data is only loaded when SEED_DEMO_DATA=true (off by default).
 */
type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;
type Tx = <T>(fn: (q: Query) => Promise<T>) => Promise<T>;

import { CATEGORIES, PROVINCES } from "@/lib/constants";

export const DEMO = {
  trader: "00000000-0000-4000-8000-000000000001",
  zra: "00000000-0000-4000-8000-000000000002",
  lender: "00000000-0000-4000-8000-000000000003",
  admin: "00000000-0000-4000-8000-000000000004",
  lenderA: "00000000-0000-4000-9000-00000000000a",
  lenderB: "00000000-0000-4000-9000-00000000000b",
  lenderC: "00000000-0000-4000-9000-00000000000c",
};

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function insertMany(query: Query, table: string, cols: string[], rows: unknown[][]) {
  for (let i = 0; i < rows.length; i += 400) {
    const chunk = rows.slice(i, i + 400);
    const params: unknown[] = [];
    const values = chunk.map((r) => `(${r.map((v) => (params.push(v), `$${params.length}`)).join(",")})`).join(",");
    await query(`INSERT INTO ${table} (${cols.join(",")}) VALUES ${values}`, params);
  }
}

const FIRST = ["Mwila", "Chanda", "Bwalya", "Mutale", "Natasha", "Mulenga", "Kunda", "Lubinda", "Nalishebo", "Mapalo", "Chilufya", "Thandiwe", "Kasonde", "Inonge", "Musonda", "Precious", "Joseph", "Grace", "Esther", "Daniel"];
const LAST = ["Banda", "Phiri", "Mwale", "Tembo", "Zulu", "Lungu", "Mumba", "Sakala", "Ngoma", "Chola", "Kapata", "Simukonda", "Mulenga", "Daka", "Nkhoma"];
const PLACES: Record<string, string[]> = {
  Lusaka: ["Soweto Market", "City Market", "Chilenje Market", "Matero", "Kalingalinga"],
  Copperbelt: ["Chisokone Market, Kitwe", "Masala Market, Ndola", "Nkana East, Kitwe", "Chingola Main Market"],
  Central: ["Kabwe Main Market", "Kapiri Mposhi"],
  Southern: ["Maramba Market, Livingstone", "Choma Market", "Mazabuka"],
  Eastern: ["Chipata Main Market", "Petauke"],
  Northern: ["Kasama Market"],
  Luapula: ["Mansa Market"],
  "North-Western": ["Solwezi Market"],
  Western: ["Mongu Market"],
  Muchinga: ["Chinsali Market"],
};

export async function ensureSeed(query: Query, tx: Tx) {
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*)::int AS n FROM users");
  await query(
    `INSERT INTO settings(key, value) VALUES
      ('est_tax_rate','0.05'),
      ('est_tax_label','Illustrative turnover-tax estimate only. Confirm your obligation with ZRA.')
     ON CONFLICT (key) DO NOTHING`,
  );
  if (n > 0 || process.env.SEED_DEMO_DATA !== "true") return;

  await tx(async (t) => {
    await insertMany(t, "lenders", ["id", "name", "kind", "description", "min_amount", "max_amount", "is_demo"], [
      [DEMO.lenderA, "Demo Microfinance A", "Microfinance", "Fictional lender for demonstration: small working-capital loans for market traders.", 500, 15000, true],
      [DEMO.lenderB, "Demo Community Bank B", "Bank", "Fictional bank for demonstration: stock and equipment loans for growing businesses.", 2000, 50000, true],
      [DEMO.lenderC, "Demo Savings Cooperative C", "Cooperative", "Fictional cooperative for demonstration: member-based savings and credit.", 300, 5000, true],
    ]);

    const users: unknown[][] = [];
    const businesses: unknown[][] = [];
    const pots: unknown[][] = [];
    const txs: unknown[][] = [];
    const acts: unknown[][] = [];
    const consents: unknown[][] = [];
    const loans: unknown[][] = [];
    const today = new Date();
    today.setUTCHours(12, 0, 0, 0);
    const dayAgo = (d: number) => new Date(today.getTime() - d * 86400000);
    let refN = 1;
    const ref = (p: string) => `${p}-DEMO-${String(refN++).padStart(6, "0")}`;

    // Staff accounts (demo sign-in only; no passwords).
    users.push(
      [DEMO.zra, "zra", "Demo", "ZRA Officer", "demo.zra", "+260970000002", null, null, true, null, true],
      [DEMO.lender, "lender", "Demo", "Lender Officer", "demo.lender", "+260970000003", null, null, true, DEMO.lenderA, true],
      [DEMO.admin, "admin", "Demo", "Platform Admin", "demo.admin", "+260970000004", null, null, true, null, true],
    );

    const N = 48;
    for (let i = 0; i < N; i++) {
      const r = rng(1000 + i);
      const main = i === 0;
      const id = main ? DEMO.trader : randomUUID();
      const first = main ? "Mwila" : FIRST[Math.floor(r() * FIRST.length)];
      const last = main ? "Banda" : LAST[Math.floor(r() * LAST.length)];
      const province = main ? "Lusaka" : PROVINCES[Math.min(PROVINCES.length - 1, Math.floor(Math.pow(r(), 1.8) * PROVINCES.length))];
      const place = main ? "Soweto Market" : PLACES[province][Math.floor(r() * PLACES[province].length)];
      const category = main ? CATEGORIES[0] : CATEGORIES[Math.floor(r() * CATEGORIES.length)];
      const joinedDaysAgo = main ? 210 : Math.floor(20 + r() * 300);
      const discipline = main ? 0.82 : 0.25 + r() * 0.7; // probability of saving on a given day
      const verifiedShare = main ? 0.7 : r() * 0.9;
      const pays = main ? 0.85 : r() * 0.95; // probability of a confirmed tax payment per month
      const daily = main ? 30 : [5, 10, 10, 15, 20, 25][Math.floor(r() * 6)];
      const avgSales = main ? 420 : 150 + r() * 1400;
      const phone = `+26097${String(1000000 + i).slice(-7)}`;

      users.push([id, "trader", first, last, main ? "mwila.banda" : `${first}.${last}${i}`.toLowerCase(), phone, main ? "mwila@example.com" : null, `19${70 + Math.floor(r() * 30)}-0${1 + Math.floor(r() * 9)}-1${Math.floor(r() * 9)}`, true, null, true]);
      businesses.push([randomUUID(), id, main ? "Mwila's Groceries" : `${last} ${category.split(" ")[0]}`, category, place, province, dayAgo(joinedDaysAgo + 400).toISOString().slice(0, 10)]);
      pots.push([id, daily, daily * 26, main ? 11000 : null]);

      const span = Math.min(joinedDaysAgo, 120);
      let potBalance = 0;
      for (let d = span; d >= 0; d--) {
        const date = dayAgo(d);
        if (date.getUTCDay() === 0 && r() < 0.7) continue; // most traders rest on Sunday
        const sales = Math.round(avgSales * (0.6 + r() * 0.8));
        const verified = r() < verifiedShare;
        acts.push([randomUUID(), id, date.toISOString().slice(0, 10), sales, verified ? "mobile_money_sim" : "self_reported", verified]);
        if (r() < discipline) {
          const amt = daily * (r() < 0.15 ? 2 : 1);
          potBalance += amt;
          const at = new Date(date.getTime() + (6 + r() * 4) * 3600000);
          txs.push([randomUUID(), id, "contribution", amt, r() < 0.3 ? "ussd" : "app", "mobile_money_sim", "confirmed", ref("SAV"), null, at.toISOString(), at.toISOString()]);
        }
        // Month end: pay tax from the pot (only some traders, only confirmed ones count).
        const next = dayAgo(d - 1);
        if (next.getUTCMonth() !== date.getUTCMonth() && d > 0 && r() < pays) {
          const monthSales = avgSales * 26;
          const due = Math.round(monthSales * 0.05);
          const amt = Math.min(due, Math.floor(potBalance * 0.8));
          if (amt > 0) {
            potBalance -= amt;
            const period = date.toISOString().slice(0, 7);
            const at = new Date(next.getTime() + 2 * 86400000);
            txs.push([randomUUID(), id, "tax_payment", amt, "app", "zra_sim", "confirmed", ref("TAX"), `ZRA-SIM-${period}-${i}`, at.toISOString(), at.toISOString()]);
          }
        }
      }
      // A couple of payments awaiting (simulated) ZRA confirmation, for the ZRA dashboard.
      if (!main && i % 9 === 3 && potBalance > 100) {
        const at = dayAgo(1).toISOString();
        txs.push([randomUUID(), id, "tax_payment", Math.round(potBalance / 2), "app", "zra_sim", "pending", ref("TAX"), null, at, null]);
      }

      if (main || r() < 0.4) {
        consents.push([randomUUID(), id, DEMO.lenderA, dayAgo(main ? 20 : Math.floor(r() * 40)).toISOString()]);
        if (main || r() < 0.6) {
          const statuses = ["submitted", "under_review", "approved", "declined"];
          loans.push([randomUUID(), id, DEMO.lenderA, main ? 3000 : Math.round(500 + r() * 8000), main ? 6 : 3 + Math.floor(r() * 9), main ? "Buy more stock before the festive season" : "Restock and expand stall", main ? "under_review" : statuses[Math.floor(r() * 4)], dayAgo(main ? 6 : Math.floor(r() * 30)).toISOString()]);
        }
      }
    }

    await insertMany(t, "users", ["id", "role", "first_name", "last_name", "username", "phone", "email", "date_of_birth", "phone_verified", "lender_id", "is_demo"], users);
    await t(`UPDATE users SET nrc_masked='******/**/1', nrc_hash='demo-'||id::text WHERE role='trader'`);
    await insertMany(t, "businesses", ["id", "user_id", "name", "category", "location", "province", "started_on"], businesses);
    await insertMany(t, "tax_pots", ["user_id", "daily_amount", "monthly_target", "est_monthly_turnover"], pots);
    await insertMany(t, "transactions", ["id", "user_id", "type", "amount", "channel", "provider", "status", "reference", "external_ref", "created_at", "confirmed_at"], txs);
    await t(`UPDATE transactions SET tax_period = to_char(created_at - interval '2 days','YYYY-MM') WHERE type='tax_payment'`);
    await insertMany(t, "business_activity", ["id", "user_id", "day", "sales", "source", "verified"], acts);
    await insertMany(t, "consents", ["id", "trader_id", "lender_id", "granted_at"], consents);
    await insertMany(t, "loan_applications", ["id", "trader_id", "lender_id", "amount", "term_months", "purpose", "status", "created_at"], loans);
    await t(`INSERT INTO audit_log(id, action, target, meta) VALUES ($1,'system.seed','demo','{"note":"Demo data created"}')`, [randomUUID()]);
  });
}

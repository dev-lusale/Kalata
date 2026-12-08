# KALATA — Digital Tax Compliance & Financial Inclusion for Zambia

> **Every Kwacha Counts. Every Trader Matters.**

Kalata helps informal traders save small amounts every day in a **Tax Pot**, pay their turnover tax to ZRA, build a **compliance score**, and — only with their consent — share their record with lenders. Traders with basic phones use the same features through **USSD**.

This repository is a working MVP ready for a pilot: a responsive web app (installable as a PWA), backend APIs, a PostgreSQL schema, authentication with roles, dashboards for traders, ZRA, lenders and administrators, and optional sample data for demonstrations.

> ⚠️ **Simulated integrations.** Kalata has **no live connection** to ZRA, mobile money operators, SMS gateways or any bank yet. Those integrations are simulated and clearly labelled in the interface. See [Integration points](#integration-points) for what has to be connected for a pilot.

---

## Getting started (first use)

Kalata starts with an empty database. There are no demo accounts.

1. Set `ADMIN_PHONE` (for example `0977123456`) in the environment. Then register in the app with that phone number and sign in. The account becomes the **platform admin**.
2. As admin, open **Lenders** to add each lender that has agreed to take part.
3. Staff register like traders. The admin then changes their role to **zra** or **lender** under **Accounts**. Lender staff also need the lender they work for.
4. Traders register themselves on the web app, or by USSD.

Until an SMS gateway is connected, the one-time registration code is shown on screen and labelled as a simulated SMS. Set `SHOW_DEMO_OTP=false` once real SMS is wired in.

To show the product with fictional sample data instead, set `SEED_DEMO_DATA=true` on an empty database.

## Core rules the product enforces

1. **Savings ≠ tax paid.** Tax Pot contributions are voluntary savings. A tax payment becomes `confirmed` only through an authorised path: ZRA confirmation via the officer screen or the signed ZRA callback. Pending payments never count as revenue.
2. **Estimated tax is labelled as an estimate.** It is turnover × a configurable rate (admin setting, default 5%) and carries a note to confirm the actual obligation with ZRA.
3. **The compliance score never guarantees a loan.** Lenders make their own decisions. Kalata does not lend.
4. **Consent first.** A lender sees a trader's record only while that trader's consent to that lender is active. Every view is written to the audit trail.

## Compliance score (0–100)

| Factor | Points | Basis |
|---|---|---|
| Confirmed tax payments | 30 | Months in the last 6 with a ZRA-confirmed payment |
| Verified business activity | 25 | Days in the last 30 with verified (mobile money) sales |
| Savings consistency | 20 | Days in the last 30 with a Tax Pot contribution |
| Record completeness | 15 | Profile and business details |
| Length of verified activity | 10 | Months of verified history |

Bands: Building (<40), Fair (40–59), Good (60–79), Strong (80+). Implemented in `src/server/score.ts`.

## Tech stack

- **Next.js 16 (App Router) + React 19 + TypeScript**, Tailwind CSS 4
- **PostgreSQL** via `postgres` when `DATABASE_URL` is set. Otherwise **PGlite**, an embedded Postgres, is used for local testing.
- Auth: scrypt password and PIN hashing, HS256 JWT in an httpOnly cookie, role-based access (`trader`, `zra`, `lender`, `admin`)

> The original brief suggested FastAPI and Flutter. This MVP uses a single Next.js codebase: API routes plus a mobile-first PWA. Each feature has a plain JSON API under `/api/*`, so a Flutter or native client can be added later without changing the backend contract.

## Run locally

```bash
npm install
cp .env.example .env.local   # optional for local testing
npm run dev                  # http://localhost:3000
```

Without `DATABASE_URL` the app uses an empty in-memory database. The data resets on restart.

```bash
npm run build && npm start   # production build
npm run db:export            # writes db/schema.sql from src/server/schema.ts
```

## Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` / `POSTGRES_URL` | PostgreSQL connection. The schema is created automatically on first start. |
| `BLOB_READ_WRITE_TOKEN` | Set automatically when a Vercel Blob store is connected; used for shared storage when there is no PostgreSQL |
| `JWT_SECRET` | Signs sessions and keyed hashes. **Set this in production.** |
| `ADMIN_PHONE` | Phone number of the first platform admin (promoted at sign-in) |
| `SHOW_DEMO_OTP` | `false` stops showing the simulated SMS code (only once a real SMS gateway is connected) |
| `SEED_DEMO_DATA` | `true` loads fictional sample traders and lenders into an empty database |
| `USSD_SIMULATOR` | `false` turns off the on-screen USSD simulator |
| `USSD_GATEWAY_SECRET` | Required `x-ussd-secret` header on `/api/ussd` |
| `ZRA_CALLBACK_SECRET` | Required `x-kalata-zra-secret` header on the ZRA callback |

## Deploy on Vercel

1. Import the repository into Vercel. No build settings are needed.
2. **For permanent data:** in the project's **Storage** tab, add a Postgres database (for example Neon). This sets `DATABASE_URL`/`POSTGRES_URL`. Then redeploy.
3. Add `JWT_SECRET` and `ADMIN_PHONE`, then redeploy.

Without PostgreSQL, Kalata can run on a **Vercel Blob store** (`BLOB_READ_WRITE_TOKEN`): the embedded database is saved there as one snapshot that every server instance shares, with conditional writes so instances never overwrite each other. That is fine for a pilot. For more traffic, add PostgreSQL; once `DATABASE_URL` is set it takes priority. With neither, data is temporary and is not shared between server instances.

## Architecture

```
src/
  app/                 pages (/, /register, /forgot, /app/*, /ussd, /zra, /lender, /admin) and API routes (/api/*)
  components/          UI (auth screens, charts, trader forms, staff shells)
  lib/                 formatting and constants (provinces, business categories)
  server/
    db.ts              Postgres / PGlite access + schema init + seeding
    schema.ts          database schema (also exported to db/schema.sql)
    auth.ts            sessions, RBAC, rate limiting, audit log
    crypto.ts          scrypt hashing, keyed HMAC, references
    score.ts           compliance score
    trader.ts          Tax Pot balance, estimates, history
    ussd.ts            USSD menu state machine
    payments.ts        tax payment settlement (confirm / reject)
    integrations.ts    simulated mobile money + SMS (replace for live)
    zra.ts, lender.ts  staff dashboards
db/schema.sql          generated SQL schema
```

### Main API endpoints

| Endpoint | Role | Purpose |
|---|---|---|
| `POST /api/auth/otp` · `register` · `login` · `reset` · `logout` | public | Registration with OTP, sign-in, password recovery |
| `POST /api/trader/save` | trader | Tax Pot contribution (simulated mobile money) |
| `POST /api/trader/pay-tax` | trader | Pay ZRA from the Tax Pot (`pending` until confirmed) |
| `PATCH /api/trader/pot` · `POST /api/trader/activity` · `POST /api/trader/pin` | trader | Savings settings, sales records, USSD PIN |
| `POST/DELETE /api/trader/consents` · `POST/PATCH /api/trader/loans` | trader | Grant or revoke lender access; apply or withdraw |
| `POST /api/zra/payments` · `GET /api/zra/report?type=` | zra, admin | Confirm or reject payments; CSV reports |
| `POST /api/lender/decision` | lender | Review, approve or decline (consented traders only) |
| `PATCH /api/admin/users` · `POST/PATCH /api/admin/lenders` · `PATCH /api/admin/settings` | admin | Roles and status; lenders; tax-estimate settings |
| `POST /api/ussd` | gateway | USSD callback (Africa's Talking format; `CON`/`END` replies) |
| `POST /api/integrations/zra/callback` | ZRA | Signed payment confirmation |
| `GET /api/health` | public | Health check |

## Integration points

| Integration | Status in this MVP | What a pilot needs |
|---|---|---|
| Mobile money (Airtel Money, MTN MoMo, Zamtel Kwacha) | **Simulated** in `src/server/integrations.ts` — payments succeed instantly | Aggregator or operator agreement; replace `collectMobileMoney` with a collection request and a webhook that confirms the transaction |
| ZRA tax payment confirmation | **Simulated** via the ZRA officer screen; the signed callback `/api/integrations/zra/callback` is ready | Agreement with ZRA on a payment reference and confirmation callback/API |
| SMS (OTP, receipts) | **Simulated** — the code is shown on screen | SMS gateway account; replace `sendSms` |
| USSD short code | **Simulator** at `/ussd`; production endpoint `/api/ussd` | Short code from a USSD aggregator pointed at `/api/ussd`, with `USSD_GATEWAY_SECRET` |
| Lenders | Added by the platform admin | Signed data-sharing agreements with each lender |
| NRC verification | Format check only; only a keyed hash and the masked last digit are stored | Identity verification service, if required |

## Security & privacy

- Passwords and PINs are hashed with scrypt and per-secret salts. OTP codes are stored as keyed hashes and expire after 10 minutes.
- The full NRC is **not stored**. Kalata keeps only a keyed hash, for duplicate checks, and a masked form.
- Role-based access is checked on every page and API route. Lenders are restricted to consented traders.
- Rate limiting covers login, OTP, PIN entry and USSD. USSD accounts lock after 3 wrong PINs.
- An audit trail records sign-ins, payments, confirmations, consent changes, lender views and decisions, and admin changes.
- Security headers include HSTS, frame denial, nosniff and a strict referrer policy.
- Data minimisation: ZRA works with aggregates and sees individual records only for payments awaiting confirmation; lenders see only consented traders; phone numbers are masked in the admin list.

The rate limiter is in-memory. Use a shared store such as Redis before scaling beyond one instance.

## Tax estimate disclaimer

Kalata's tax figures are **illustrative estimates**. Turnover tax rates and thresholds are set by ZRA and can change. The default rate is an admin-editable setting, not legal advice. Traders should confirm their obligations with ZRA.

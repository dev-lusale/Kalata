/**
 * Kalata PostgreSQL schema (source of truth).
 * `npm run db:export` writes the same SQL to db/schema.sql for DBAs and migrations.
 *
 * Key rule: voluntary savings, estimated tax and confirmed tax payments are kept
 * strictly separate. A tax payment only becomes `confirmed` through an authorised
 * payment / ZRA confirmation path (simulated in the MVP).
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY,
  role            TEXT NOT NULL CHECK (role IN ('trader','zra','lender','admin')),
  first_name      TEXT NOT NULL,
  last_name       TEXT NOT NULL,
  username        TEXT UNIQUE,
  phone           TEXT NOT NULL UNIQUE,
  email           TEXT,
  date_of_birth   DATE,
  nrc_masked      TEXT,                 -- e.g. ******/**/1 (only last digit kept readable)
  nrc_hash        TEXT,                 -- keyed hash for duplicate checks; raw NRC is never stored
  password_hash   TEXT,
  pin_hash        TEXT,                 -- 4-digit PIN for USSD / quick access
  phone_verified  BOOLEAN NOT NULL DEFAULT FALSE,
  lender_id       UUID,                 -- for lender staff
  is_demo         BOOLEAN NOT NULL DEFAULT FALSE,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_login_at   TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS businesses (
  id          UUID PRIMARY KEY,
  user_id     UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  location    TEXT NOT NULL,           -- market / street / area
  province    TEXT NOT NULL,
  started_on  DATE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Voluntary daily tax savings ("Tax Pot"). Balance is derived from transactions.
CREATE TABLE IF NOT EXISTS tax_pots (
  user_id                UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  daily_amount           NUMERIC(12,2) NOT NULL DEFAULT 10,
  monthly_target         NUMERIC(12,2) NOT NULL DEFAULT 300,
  est_monthly_turnover   NUMERIC(14,2),   -- trader's own estimate (optional)
  reminders_enabled      BOOLEAN NOT NULL DEFAULT TRUE,
  reminder_time          TEXT NOT NULL DEFAULT '18:00',
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- contribution  = voluntary saving into the Tax Pot
-- tax_payment   = money sent to ZRA; only 'confirmed' after authorised confirmation
-- withdrawal    = money taken back out of the Tax Pot
CREATE TABLE IF NOT EXISTS transactions (
  id            UUID PRIMARY KEY,
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type          TEXT NOT NULL CHECK (type IN ('contribution','tax_payment','withdrawal')),
  amount        NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  channel       TEXT NOT NULL CHECK (channel IN ('app','ussd','web','system')),
  provider      TEXT NOT NULL,          -- e.g. 'mobile_money_sim', 'zra_sim'
  status        TEXT NOT NULL CHECK (status IN ('pending','confirmed','failed','cancelled')),
  reference     TEXT NOT NULL UNIQUE,
  external_ref  TEXT,                   -- reference from the payment provider / ZRA
  tax_period    TEXT,                   -- YYYY-MM for tax payments
  is_simulated  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS tx_user_created ON transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS tx_type_status ON transactions(type, status);

-- Daily business activity (sales). 'verified' only when it comes from a trusted source
-- (e.g. mobile money statement); self-reported records count less in the score.
CREATE TABLE IF NOT EXISTS business_activity (
  id          UUID PRIMARY KEY,
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day         DATE NOT NULL,
  sales       NUMERIC(14,2) NOT NULL CHECK (sales >= 0),
  source      TEXT NOT NULL CHECK (source IN ('self_reported','mobile_money_sim')),
  verified    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, day, source)
);

CREATE TABLE IF NOT EXISTS score_history (
  id           UUID PRIMARY KEY,
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score        INT NOT NULL CHECK (score BETWEEN 0 AND 100),
  factors      JSONB NOT NULL,
  computed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS score_user_time ON score_history(user_id, computed_at DESC);

CREATE TABLE IF NOT EXISTS lenders (
  id           UUID PRIMARY KEY,
  name         TEXT NOT NULL,
  kind         TEXT NOT NULL,           -- bank, microfinance, savings group…
  description  TEXT NOT NULL,
  min_amount   NUMERIC(12,2) NOT NULL,
  max_amount   NUMERIC(12,2) NOT NULL,
  is_demo      BOOLEAN NOT NULL DEFAULT TRUE,
  active       BOOLEAN NOT NULL DEFAULT TRUE
);

-- Trader-controlled consent to share records with a specific lender.
CREATE TABLE IF NOT EXISTS consents (
  id          UUID PRIMARY KEY,
  trader_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lender_id   UUID NOT NULL REFERENCES lenders(id) ON DELETE CASCADE,
  scope       TEXT NOT NULL DEFAULT 'profile,score,transactions,activity',
  granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS consent_lookup ON consents(lender_id, trader_id);

CREATE TABLE IF NOT EXISTS loan_applications (
  id             UUID PRIMARY KEY,
  trader_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lender_id      UUID NOT NULL REFERENCES lenders(id),
  amount         NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  term_months    INT NOT NULL CHECK (term_months BETWEEN 1 AND 36),
  purpose        TEXT NOT NULL,
  status         TEXT NOT NULL CHECK (status IN ('submitted','under_review','approved','declined','withdrawn')),
  decision_note  TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One-time codes. In the MVP the SMS gateway is simulated (code shown on screen in demo mode).
CREATE TABLE IF NOT EXISTS otp_codes (
  id          UUID PRIMARY KEY,
  phone       TEXT NOT NULL,
  purpose     TEXT NOT NULL CHECK (purpose IN ('register','reset')),
  code_hash   TEXT NOT NULL,
  attempts    INT NOT NULL DEFAULT 0,
  expires_at  TIMESTAMPTZ NOT NULL,
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS otp_phone ON otp_codes(phone, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_log (
  id          UUID PRIMARY KEY,
  actor_id    UUID,
  actor_role  TEXT,
  action      TEXT NOT NULL,
  target      TEXT,
  meta        JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_time ON audit_log(created_at DESC);

CREATE TABLE IF NOT EXISTS settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);
`;

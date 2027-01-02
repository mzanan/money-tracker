import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  pgPolicy,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { ACCOUNT_PURPOSES } from "@/lib/constants/accountPurposes";
import {
  DUPLICATE_STEPS,
  SHEET_ROW_STATUSES,
} from "@/lib/constants/sheetImport";
import type { FxRates, LedgerRevisionSnapshot } from "@/types/db";

export const NOW_ISO = sql`to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

// ---------------------------------------------------------------------------
// Better Auth tables. Column names match Better Auth's Drizzle adapter
// expectations (camelCase). Do not snake_case these.
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified")
    .notNull()
    .default(false),
  image: text("image"),
  createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" }).notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true, mode: "date" }).notNull(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expiresAt", { withTimezone: true, mode: "date" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" }).notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, mode: "date" }).notNull(),
    ipAddress: text("ipAddress"),
    userAgent: text("userAgent"),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("accountId").notNull(),
    providerId: text("providerId").notNull(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("accessToken"),
    refreshToken: text("refreshToken"),
    idToken: text("idToken"),
    accessTokenExpiresAt: timestamp("accessTokenExpiresAt", { withTimezone: true, mode: "date" }),
    refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt", { withTimezone: true, mode: "date" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" }).notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, mode: "date" }).notNull(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expiresAt", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: timestamp("createdAt", { withTimezone: true, mode: "date" }).notNull(),
    updatedAt: timestamp("updatedAt", { withTimezone: true, mode: "date" }).notNull(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ---------------------------------------------------------------------------
// App tables. Columns kept snake_case to match the Transaction / UserSettings
// shape the rest of the codebase already uses.
// ---------------------------------------------------------------------------

export const locations = pgTable("locations", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  user_id: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  start_date: date("start_date", { mode: "string" }),
  end_date: date("end_date", { mode: "string" }),
  created_at: text("created_at")
    .notNull()
    .default(NOW_ISO),
});

export const accounts = pgTable(
  "accounts",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    label: text("label").notNull(),
    currency: text("currency"),
    purpose: text("purpose", { enum: ACCOUNT_PURPOSES }),
    expected_on: date("expected_on", { mode: "string" }),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
    updated_at: text("updated_at")
      .notNull()
      .default(NOW_ISO)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [uniqueIndex("accounts_user_source_uniq").on(t.user_id, t.source)],
);

export const user_settings = pgTable(
  "user_settings",
  {
    user_id: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    currencies: jsonb("currencies")
      .$type<string[]>()
      .notNull(),
    fixed_labels: jsonb("fixed_labels")
      .$type<string[]>()
      .notNull()
      .default([]),
    base_currency: text("base_currency").notNull(),
    timezone: text("timezone"),
    cash_enabled: boolean("cash_enabled")
      .notNull()
      .default(false),
    default_source: text("default_source"),
    archived_sources: jsonb("archived_sources")
      .$type<string[]>()
      .notNull()
      .default([]),
    calendar_token: text("calendar_token"),
    ai_provider: text("ai_provider", { enum: ["google", "groq"] }),
    ai_model: text("ai_model"),
    ai_api_key: text("ai_api_key"),
    onboarded_at: text("onboarded_at"),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
    updated_at: text("updated_at")
      .notNull()
      .default(NOW_ISO)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [
    uniqueIndex("user_settings_calendar_token_uniq").on(t.calendar_token),
  ],
);

export const csv_import_locks = pgTable(
  "csv_import_locks",
  {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
  },
  (t) => [primaryKey({ columns: [t.user_id, t.source] })],
);

export const sheet_import_layouts = pgTable(
  "sheet_import_layouts",
  {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    signature: text("signature").notNull(),
    recipe_version: integer("recipe_version").notNull(),
    conventions: jsonb("conventions").notNull(),
    last_source: text("last_source").notNull(),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
    updated_at: text("updated_at")
      .notNull()
      .default(NOW_ISO)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [primaryKey({ columns: [t.user_id, t.signature] })],
);

export const sheet_imports = pgTable(
  "sheet_imports",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    file_name: text("file_name").notNull(),
    imported_count: integer("imported_count").notNull().default(0),
    skipped_count: integer("skipped_count").notNull().default(0),
    not_read_count: integer("not_read_count").notNull().default(0),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
    undone_at: text("undone_at"),
  },
  (t) => [
    index("sheet_imports_user_idx").on(t.user_id, t.created_at),
    unique("sheet_imports_owner_uniq").on(t.user_id, t.id),
  ],
);

export const sheet_import_rows = pgTable(
  "sheet_import_rows",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    import_id: text("import_id").notNull(),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    sheet: text("sheet").notNull(),
    row: integer("row").notNull(),
    status: text("status", { enum: SHEET_ROW_STATUSES }).notNull(),
    step: text("step", { enum: DUPLICATE_STEPS }),
    reason: text("reason"),
    external_id: text("external_id"),
    matched_transaction_id: text("matched_transaction_id"),
  },
  (t) => [
    index("sheet_import_rows_import_idx").on(t.import_id),
    foreignKey({
      name: "sheet_import_rows_owner_import_fk",
      columns: [t.user_id, t.import_id],
      foreignColumns: [sheet_imports.user_id, sheet_imports.id],
    }).onDelete("cascade"),
  ],
);

export const fx_rates_cache = pgTable("fx_rates_cache", {
  base: text("base").primaryKey(),
  rates: jsonb("rates").$type<FxRates>().notNull(),
  fetched_at: text("fetched_at")
    .notNull()
    .default(NOW_ISO),
  provider_updated_at: text("provider_updated_at"),
  next_update_at: text("next_update_at"),
});

export const fx_rates_daily = pgTable("fx_rates_daily", {
  date: date("date", { mode: "string" }).primaryKey(),
  rates: jsonb("rates").$type<FxRates>().notNull(),
  source: text("source").notNull(),
  fetched_at: text("fetched_at")
    .notNull()
    .default(NOW_ISO),
});

export const api_integrations = pgTable(
  "api_integrations",
  {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: ["bybit"] }).notNull(),
    api_key: text("api_key").notNull(),
    api_secret: text("api_secret"),
    extra: jsonb("extra")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    import_income: boolean("import_income")
      .notNull()
      .default(false),
    auto_sync: boolean("auto_sync")
      .notNull()
      .default(true),
    last_synced_at: text("last_synced_at"),
    last_error: text("last_error"),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
    updated_at: text("updated_at")
      .notNull()
      .default(NOW_ISO)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [primaryKey({ columns: [t.user_id, t.provider] })],
);

export const recurring_payments = pgTable(
  "recurring_payments",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    amount: doublePrecision("amount"),
    currency: text("currency"),
    frequency: text("frequency", {
      enum: ["WEEKLY", "MONTHLY", "YEARLY", "CUSTOM_MONTHS"],
    }).notNull(),
    interval_months: integer("interval_months"),
    installments_total: integer("installments_total"),
    installments_paid: integer("installments_paid").notNull().default(0),
    last_paid_on: date("last_paid_on", { mode: "string" }),
    next_due_on: date("next_due_on", { mode: "string" }).notNull(),
    scheduled_day: integer("scheduled_day"),
    source: text("source"),
    note: text("note"),
    active: boolean("active").notNull().default(true),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
    updated_at: text("updated_at")
      .notNull()
      .default(NOW_ISO)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [
    check(
      "recurring_payments_scheduled_day",
      sql`${t.scheduled_day} between 1 and 31`,
    ),
    check("recurring_payments_amount_positive", sql`${t.amount} > 0`),
    unique("recurring_payments_owner_uniq").on(t.user_id, t.id),
  ],
);

export const usage_events = pgTable(
  "usage_events",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    event: text("event", {
      enum: [
        "signup",
        "image_extract_success",
        "image_extract_error",
        "chat_message",
      ],
    }).notNull(),
    detail: text("detail"),
    country: text("country"),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
  },
  (t) => [
    index("usage_events_user_created_idx").on(t.user_id, t.created_at),
    index("usage_events_event_created_idx").on(t.event, t.created_at),
    check(
      "usage_events_event_check",
      sql`${t.event} IN ('signup', 'image_extract_success', 'image_extract_error', 'chat_message')`,
    ),
  ],
);

export const crypto_assets = pgTable(
  "crypto_assets",
  {
    code: text("code").primaryKey(),
    name: text("name").notNull(),
    scale: integer("scale").notNull(),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
  },
  (t) => [check("crypto_assets_scale_check", sql`${t.scale} BETWEEN 0 AND 8`)],
);

export const LEDGER_ACCOUNT_KINDS = [
  "asset",
  "liability",
  "expense",
  "income",
  "bridge",
  "pending",
  "transit",
  "equity",
] as const;

export const ledger_accounts = pgTable(
  "ledger_accounts",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: LEDGER_ACCOUNT_KINDS }).notNull(),
    key: text("key").notNull(),
    institution: text("institution"),
    name: text("name").notNull(),
    currency: text("currency").notNull(),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
  },
  (t) => [
    check(
      "ledger_accounts_kind_check",
      sql`${t.kind} IN ('asset', 'liability', 'expense', 'income', 'bridge', 'pending', 'transit', 'equity')`,
    ),
    uniqueIndex("ledger_accounts_identity_uniq").on(
      t.user_id,
      t.kind,
      t.key,
      t.currency,
    ),
    unique("ledger_accounts_owner_currency_uniq").on(
      t.user_id,
      t.id,
      t.currency,
    ),
  ],
);

export const ledger_debts = pgTable(
  "ledger_debts",
  {
    account_id: text("account_id").primaryKey(),
    user_id: text("user_id").notNull(),
    currency: text("currency").notNull(),
    opened_on: date("opened_on", { mode: "string" }).notNull(),
    balance_known: boolean("balance_known").notNull(),
  },
  (t) => [
    foreignKey({
      name: "ledger_debts_account_fk",
      columns: [t.user_id, t.account_id, t.currency],
      foreignColumns: [
        ledger_accounts.user_id,
        ledger_accounts.id,
        ledger_accounts.currency,
      ],
    }).onDelete("cascade"),
    unique("ledger_debts_owner_account_uniq").on(t.user_id, t.account_id),
    pgPolicy("ledger_debts_owner", {
      to: "app_rw",
      using: sql`${t.user_id} = (SELECT current_setting('app.user_id', true))`,
      withCheck: sql`${t.user_id} = (SELECT current_setting('app.user_id', true))`,
    }),
  ],
).enableRLS();

export const ledger_debt_dues = pgTable(
  "ledger_debt_dues",
  {
    user_id: text("user_id").notNull(),
    account_id: text("account_id").notNull(),
    due_on: date("due_on", { mode: "string" }).notNull(),
    amount_minor: bigint("amount_minor", { mode: "number" }),
    origin: text("origin", {
      enum: ["opening", "date_only", "manual"],
    }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.user_id, t.account_id, t.due_on] }),
    foreignKey({
      name: "ledger_debt_dues_owner_fk",
      columns: [t.user_id, t.account_id],
      foreignColumns: [ledger_debts.user_id, ledger_debts.account_id],
    }).onDelete("cascade"),
    check(
      "ledger_debt_dues_amount_check",
      sql`${t.amount_minor} BETWEEN 1 AND 9007199254740991`,
    ),
    check(
      "ledger_debt_dues_origin_check",
      sql`${t.origin} = 'date_only' OR (${t.origin} IN ('opening', 'manual') AND ${t.amount_minor} IS NOT NULL)`,
    ),
    pgPolicy("ledger_debt_dues_owner", {
      to: "app_rw",
      using: sql`${t.user_id} = (SELECT current_setting('app.user_id', true))`,
      withCheck: sql`${t.user_id} = (SELECT current_setting('app.user_id', true))`,
    }),
  ],
).enableRLS();

export const ledger_transactions = pgTable(
  "ledger_transactions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    occurred_on: date("occurred_on", { mode: "string" }).notNull(),
    occurred_at: text("occurred_at").notNull(),
    note: text("note"),
    comment: text("comment"),
    tags: jsonb("tags")
      .$type<string[]>()
      .notNull()
      .default([]),
    recurring_id: text("recurring_id"),
    is_fixed: boolean("is_fixed"),
    budget_month: text("budget_month"),
    transit_destination: text("transit_destination"),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
  },
  (t) => [
    index("ledger_transactions_user_occurred_idx").on(t.user_id, t.occurred_on),
    unique("ledger_transactions_owner_uniq").on(t.user_id, t.id),
    foreignKey({
      name: "ledger_transactions_reminder_fk",
      columns: [t.user_id, t.recurring_id],
      foreignColumns: [recurring_payments.user_id, recurring_payments.id],
    }).onDelete("set null"),
  ],
);

export const LEDGER_ENTRY_ROLES = [
  "amount",
  "fee",
  "spread",
  "withdrawal",
] as const;

export function ledgerEntryColumns() {
  return {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    transaction_id: text("transaction_id").notNull(),
    account_id: text("account_id").notNull(),
    currency: text("currency").notNull(),
    role: text("role", { enum: LEDGER_ENTRY_ROLES }).notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    occurred_on: date("occurred_on", { mode: "string" }).notNull(),
    legacy_tx_id: text("legacy_tx_id"),
  };
}

export const ledger_entries = pgTable(
  "ledger_entries",
  {
    ...ledgerEntryColumns(),
    debt_due_on: date("debt_due_on", { mode: "string" }),
  },
  (t) => [
    check("ledger_entries_amount_nonzero", sql`${t.amount} <> 0`),
    check(
      "ledger_entries_amount_safe_integer",
      sql`${t.amount} BETWEEN -9007199254740991 AND 9007199254740991`,
    ),
    check(
      "ledger_entries_role_check",
      sql`${t.role} IN ('amount', 'fee', 'spread', 'withdrawal')`,
    ),
    foreignKey({
      name: "ledger_entries_debt_due_fk",
      columns: [t.user_id, t.account_id, t.debt_due_on],
      foreignColumns: [
        ledger_debt_dues.user_id,
        ledger_debt_dues.account_id,
        ledger_debt_dues.due_on,
      ],
    }),
    foreignKey({
      name: "ledger_entries_account_fk",
      columns: [t.user_id, t.account_id, t.currency],
      foreignColumns: [
        ledger_accounts.user_id,
        ledger_accounts.id,
        ledger_accounts.currency,
      ],
    }),
    foreignKey({
      name: "ledger_entries_transaction_fk",
      columns: [t.user_id, t.transaction_id],
      foreignColumns: [ledger_transactions.user_id, ledger_transactions.id],
    }).onDelete("cascade"),
    index("ledger_entries_account_occurred_idx").on(
      t.account_id,
      t.occurred_on,
    ),
    index("ledger_entries_user_idx").on(t.user_id),
    index("ledger_entries_transaction_idx").on(t.transaction_id),
  ],
);

export const ledger_revisions = pgTable(
  "ledger_revisions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    transaction_id: text("transaction_id").notNull(),
    snapshot: jsonb("snapshot")
      .$type<LedgerRevisionSnapshot>()
      .notNull(),
    created_at: text("created_at")
      .notNull()
      .default(NOW_ISO),
  },
  (t) => [
    foreignKey({
      name: "ledger_revisions_transaction_fk",
      columns: [t.user_id, t.transaction_id],
      foreignColumns: [ledger_transactions.user_id, ledger_transactions.id],
    }).onDelete("cascade"),
    index("ledger_revisions_transaction_idx").on(t.transaction_id),
  ],
);

export const ledger_external_ids = pgTable(
  "ledger_external_ids",
  {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    origin: text("origin").notNull(),
    external_id: text("external_id").notNull(),
    transaction_id: text("transaction_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.user_id, t.origin, t.external_id] }),
    index("ledger_external_ids_transaction_idx").on(t.transaction_id),
    foreignKey({
      name: "ledger_external_ids_owner_transaction_fk",
      columns: [t.user_id, t.transaction_id],
      foreignColumns: [ledger_transactions.user_id, ledger_transactions.id],
    }).onDelete("cascade"),
  ],
);

function fundColumns() {
  return {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    currency: text("currency").notNull(),
    amount_minor: bigint("amount_minor", { mode: "number" }).notNull(),
  };
}

function ownerPolicy(name: string) {
  return pgPolicy(name, {
    to: "app_rw",
    using: sql`user_id = (SELECT current_setting('app.user_id', true))`,
    withCheck: sql`user_id = (SELECT current_setting('app.user_id', true))`,
  });
}

export const emergency_reserves = pgTable(
  "emergency_reserves",
  {
    ...fundColumns(),
    source: text("source").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.user_id, t.source, t.currency] }),
    check(
      "reserve_target_check",
      sql`${t.amount_minor} BETWEEN 1 AND 9007199254740991`,
    ),
    ownerPolicy("emergency_reserves_owner"),
  ],
).enableRLS();

export const emergency_spending = pgTable(
  "emergency_spending",
  fundColumns(),
  (t) => [
    primaryKey({ columns: [t.user_id] }),
    check(
      "emergency_spending_check",
      sql`${t.amount_minor} BETWEEN 0 AND 9007199254740991`,
    ),
    ownerPolicy("emergency_spending_owner"),
  ],
).enableRLS();

export const debt_reminders = pgTable(
  "debt_reminders",
  {
    user_id: text("user_id").notNull(),
    account_id: text("account_id").primaryKey(),
    reminder_id: text("reminder_id").notNull().unique(),
    version: text("version")
      .notNull()
      .$defaultFn(() => crypto.randomUUID()),
    installment_minor: bigint("installment_minor", {
      mode: "number",
    }).notNull(),
  },
  (t) => [
    foreignKey({
      name: "debt_reminders_debt_fk",
      columns: [t.user_id, t.account_id],
      foreignColumns: [ledger_debts.user_id, ledger_debts.account_id],
    }).onDelete("cascade"),
    foreignKey({
      name: "debt_reminders_reminder_fk",
      columns: [t.user_id, t.reminder_id],
      foreignColumns: [recurring_payments.user_id, recurring_payments.id],
    }).onDelete("cascade"),
    check(
      "debt_reminders_amount_check",
      sql`${t.installment_minor} BETWEEN 1 AND 9007199254740991`,
    ),
    ownerPolicy("debt_reminders_owner"),
  ],
).enableRLS();

export const manual_submissions = pgTable(
  "manual_submissions",
  {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    request_id: text("request_id").notNull(),
    input_hash: text("input_hash").notNull(),
    transaction_id: text("transaction_id").notNull(),
    first_entry: boolean("first_entry").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.user_id, t.request_id] }),
    ownerPolicy("manual_submissions_owner"),
  ],
).enableRLS();

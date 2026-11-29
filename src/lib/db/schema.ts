import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import { ACCOUNT_PURPOSES } from "@/lib/constants/accountPurposes";
import {
  DUPLICATE_STEPS,
  SHEET_ROW_STATUSES,
} from "@/lib/constants/sheetImport";
import type { FxRates, LedgerRevisionSnapshot } from "@/types/db";

// ---------------------------------------------------------------------------
// Better Auth tables. Column names match Better Auth's Drizzle adapter
// expectations (camelCase). Do not snake_case these.
// ---------------------------------------------------------------------------

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: integer("emailVerified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ipAddress"),
    userAgent: text("userAgent"),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = sqliteTable(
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
    accessTokenExpiresAt: integer("accessTokenExpiresAt", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refreshTokenExpiresAt", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ---------------------------------------------------------------------------
// App tables. Columns kept snake_case to match the Transaction / UserSettings
// shape the rest of the codebase already uses. Money amounts are stored as
// REAL (double) — fine for personal-finance precision (15-17 sig digits).
// ---------------------------------------------------------------------------

export const transactions = sqliteTable(
  "transactions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["income", "expense"] }).notNull(),
    amount_original: real("amount_original").notNull(),
    currency_original: text("currency_original").notNull(),
    fx_rates_snapshot: text("fx_rates_snapshot", { mode: "json" })
      .$type<FxRates>()
      .notNull(),
    tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default([]),
    note: text("note"),
    comment: text("comment"),
    occurred_on: text("occurred_on").notNull(),
    occurred_at: text("occurred_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    source: text("source").notNull().default("manual"),
    external_id: text("external_id"),
    transfer_group: text("transfer_group"),
    recurring_id: text("recurring_id").references(
      () => recurring_payments.id,
      { onDelete: "set null" },
    ),
    is_fixed: integer("is_fixed", { mode: "boolean" }),
    budget_month: text("budget_month"),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updated_at: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [
    check("transactions_kind_check", sql`${t.kind} IN ('income', 'expense')`),
    check("transactions_amount_positive", sql`${t.amount_original} > 0`),
    uniqueIndex("transactions_source_external_uniq").on(
      t.user_id,
      t.source,
      t.external_id,
    ),
    index("transactions_user_occurred_idx").on(t.user_id, t.occurred_on),
  ],
);

export const locations = sqliteTable("locations", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  user_id: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  start_date: text("start_date"),
  end_date: text("end_date"),
  created_at: text("created_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});

export const accounts = sqliteTable(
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
    expected_on: text("expected_on"),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updated_at: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [uniqueIndex("accounts_user_source_uniq").on(t.user_id, t.source)],
);

export const merchant_categories = sqliteTable(
  "merchant_categories",
  {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    merchant: text("merchant").notNull(),
    category: text("category"),
    source: text("source", { enum: ["ai", "user"] }).notNull(),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => [
    primaryKey({ columns: [t.user_id, t.merchant] }),
    check(
      "merchant_categories_source_check",
      sql`${t.source} IN ('ai', 'user')`,
    ),
  ],
);

export const user_settings = sqliteTable(
  "user_settings",
  {
    user_id: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    // currencies is a JSON-encoded string[] in storage; reads/writes are typed
    // as string[] via Drizzle's json mode.
    currencies: text("currencies", { mode: "json" })
      .$type<string[]>()
      .notNull(),
    fixed_labels: text("fixed_labels", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    base_currency: text("base_currency").notNull(),
    timezone: text("timezone"),
    cash_enabled: integer("cash_enabled", { mode: "boolean" })
      .notNull()
      .default(false),
    default_source: text("default_source"),
    archived_sources: text("archived_sources", { mode: "json" })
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
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updated_at: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [
    uniqueIndex("user_settings_calendar_token_uniq").on(t.calendar_token),
  ],
);

export const csv_import_locks = sqliteTable(
  "csv_import_locks",
  {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => [primaryKey({ columns: [t.user_id, t.source] })],
);

export const sheet_import_layouts = sqliteTable(
  "sheet_import_layouts",
  {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    signature: text("signature").notNull(),
    recipe_version: integer("recipe_version").notNull(),
    conventions: text("conventions", { mode: "json" }).notNull(),
    last_source: text("last_source").notNull(),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updated_at: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [primaryKey({ columns: [t.user_id, t.signature] })],
);

export const sheet_imports = sqliteTable(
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
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    undone_at: text("undone_at"),
  },
  (t) => [
    index("sheet_imports_user_idx").on(t.user_id, t.created_at),
    uniqueIndex("sheet_imports_owner_uniq").on(t.user_id, t.id),
  ],
);

export const sheet_import_rows = sqliteTable(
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

export const fx_rates_cache = sqliteTable("fx_rates_cache", {
  base: text("base").primaryKey(),
  rates: text("rates", { mode: "json" }).$type<FxRates>().notNull(),
  fetched_at: text("fetched_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  provider_updated_at: text("provider_updated_at"),
  next_update_at: text("next_update_at"),
});

export const fx_rates_daily = sqliteTable("fx_rates_daily", {
  date: text("date").primaryKey(),
  rates: text("rates", { mode: "json" }).$type<FxRates>().notNull(),
  source: text("source").notNull(),
  fetched_at: text("fetched_at")
    .notNull()
    .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
});

export const api_integrations = sqliteTable(
  "api_integrations",
  {
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: ["bybit"] }).notNull(),
    api_key: text("api_key").notNull(),
    api_secret: text("api_secret"),
    extra: text("extra", { mode: "json" })
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    import_income: integer("import_income", { mode: "boolean" })
      .notNull()
      .default(false),
    auto_sync: integer("auto_sync", { mode: "boolean" })
      .notNull()
      .default(true),
    last_synced_at: text("last_synced_at"),
    last_error: text("last_error"),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updated_at: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [primaryKey({ columns: [t.user_id, t.provider] })],
);

export const recurring_payments = sqliteTable(
  "recurring_payments",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    amount: real("amount"),
    currency: text("currency"),
    frequency: text("frequency", {
      enum: ["WEEKLY", "MONTHLY", "YEARLY", "CUSTOM_MONTHS"],
    }).notNull(),
    interval_months: integer("interval_months"),
    installments_total: integer("installments_total"),
    installments_paid: integer("installments_paid").notNull().default(0),
    last_paid_on: text("last_paid_on"),
    next_due_on: text("next_due_on").notNull(),
    source: text("source"),
    note: text("note"),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
    updated_at: text("updated_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`)
      .$onUpdate(() => new Date().toISOString()),
  },
  (t) => [check("recurring_payments_amount_positive", sql`${t.amount} > 0`)],
);

export const usage_events = sqliteTable(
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
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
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

export const crypto_assets = sqliteTable(
  "crypto_assets",
  {
    code: text("code").primaryKey(),
    name: text("name").notNull(),
    scale: integer("scale").notNull(),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => [check("crypto_assets_scale_check", sql`${t.scale} BETWEEN 0 AND 8`)],
);

export const LEDGER_ACCOUNT_KINDS = [
  "asset",
  "expense",
  "income",
  "bridge",
  "pending",
  "transit",
  "equity",
] as const;

export const ledger_accounts = sqliteTable(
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
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => [
    check(
      "ledger_accounts_kind_check",
      sql`${t.kind} IN ('asset', 'expense', 'income', 'bridge', 'pending', 'transit', 'equity')`,
    ),
    uniqueIndex("ledger_accounts_identity_uniq").on(
      t.user_id,
      t.kind,
      t.key,
      t.currency,
    ),
    uniqueIndex("ledger_accounts_owner_currency_uniq").on(
      t.user_id,
      t.id,
      t.currency,
    ),
  ],
);

export const ledger_transactions = sqliteTable(
  "ledger_transactions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    occurred_on: text("occurred_on").notNull(),
    occurred_at: text("occurred_at").notNull(),
    note: text("note"),
    comment: text("comment"),
    tags: text("tags", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default([]),
    recurring_id: text("recurring_id").references(() => recurring_payments.id, {
      onDelete: "set null",
    }),
    is_fixed: integer("is_fixed", { mode: "boolean" }),
    budget_month: text("budget_month"),
    transit_destination: text("transit_destination"),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
  },
  (t) => [
    index("ledger_transactions_user_occurred_idx").on(t.user_id, t.occurred_on),
    uniqueIndex("ledger_transactions_owner_uniq").on(t.user_id, t.id),
  ],
);

export const LEDGER_ENTRY_ROLES = [
  "amount",
  "fee",
  "spread",
  "withdrawal",
] as const;

export const ledger_entries = sqliteTable(
  "ledger_entries",
  {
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
    amount: integer("amount").notNull(),
    occurred_on: text("occurred_on").notNull(),
    legacy_tx_id: text("legacy_tx_id"),
  },
  (t) => [
    check("ledger_entries_amount_nonzero", sql`${t.amount} <> 0`),
    check(
      "ledger_entries_role_check",
      sql`${t.role} IN ('amount', 'fee', 'spread', 'withdrawal')`,
    ),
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

export const ledger_revisions = sqliteTable(
  "ledger_revisions",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    user_id: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    transaction_id: text("transaction_id").notNull(),
    snapshot: text("snapshot", { mode: "json" })
      .$type<LedgerRevisionSnapshot>()
      .notNull(),
    created_at: text("created_at")
      .notNull()
      .default(sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`),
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

export const ledger_external_ids = sqliteTable(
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

import type {
  accounts,
  api_integrations,
  fx_rates_cache,
  ledger_accounts,
  ledger_entries,
  ledger_revisions,
  ledger_transactions,
  locations,
  recurring_payments,
  user_settings,
} from "@/lib/db/schema";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/** USD-based exchange rates map, e.g. { USD: 1, VND: 25400, EUR: 0.92 }. */
export type FxRates = Record<string, number>;

export type TransactionKind = "income" | "expense";

export type UserSettings = typeof user_settings.$inferSelect;
export type UserSettingsInsert = typeof user_settings.$inferInsert;
export type UserSettingsUpdate = Partial<UserSettingsInsert>;

/**
 * Settings shape safe to serialize to the client. Omits the calendar
 * capability token, read server-side only, never sent to the browser.
 */
export type ClientSettings = Omit<
  UserSettings,
  "calendar_token" | "ai_api_key"
> & { hasAiKey: boolean };

export type AssistantSettings = Pick<
  UserSettings,
  "base_currency" | "timezone" | "ai_provider" | "ai_model" | "ai_api_key"
>;

export type FxRatesCache = typeof fx_rates_cache.$inferSelect;

export type ApiIntegration = typeof api_integrations.$inferSelect;
export type ApiIntegrationInsert = typeof api_integrations.$inferInsert;
export type ApiIntegrationUpdate = Partial<ApiIntegrationInsert>;
export type IntegrationProvider = ApiIntegration["provider"];

/**
 * Integration shape safe to serialize to the client. Excludes api_key/api_secret
 * — credentials live server-side only and are never echoed back to the browser.
 */
export interface IntegrationSummary {
  importIncome: boolean;
  autoSync: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export type Location = typeof locations.$inferSelect;
export type LocationInsert = typeof locations.$inferInsert;

export type RecurringPayment = typeof recurring_payments.$inferSelect;
export type RecurringPaymentInsert = typeof recurring_payments.$inferInsert;
export type RecurringPaymentUpdate = Partial<RecurringPaymentInsert>;
export type RecurringFrequency = RecurringPayment["frequency"];

export type Account = typeof accounts.$inferSelect;
export type AccountInsert = typeof accounts.$inferInsert;

export type LedgerAccount = typeof ledger_accounts.$inferSelect;
export type LedgerAccountInsert = typeof ledger_accounts.$inferInsert;
export type LedgerAccountKind = LedgerAccount["kind"];
export type LedgerTransaction = typeof ledger_transactions.$inferSelect;
export type LedgerTransactionInsert = typeof ledger_transactions.$inferInsert;
export type LedgerEntry = typeof ledger_entries.$inferSelect;
export type LedgerEntryInsert = typeof ledger_entries.$inferInsert;
export type LedgerEntryRole = LedgerEntry["role"];
export type LedgerRevision = typeof ledger_revisions.$inferSelect;

export type PaymentState = Pick<
  RecurringPayment,
  "installments_paid" | "last_paid_on" | "next_due_on" | "active"
> & { scheduled_day?: number | null };

export interface LedgerRevisionSnapshot {
  payment?: { reminderId: string; before: PaymentState; after: PaymentState };
  undoPayment?: string;
  transaction: LedgerTransaction;
  entries: LedgerEntry[];
}

import { getTableColumns, getTableName, sql } from "drizzle-orm";
import { pgTable } from "drizzle-orm/pg-core";

import { ledger_entries, ledgerEntryColumns } from "./schema";

export const standardEntries = pgTable(
  getTableName(ledger_entries),
  ledgerEntryColumns(),
);

export const revisionFields = {
  ...getTableColumns(ledger_entries),
  debt_due_on: sql<string | null>`to_jsonb(${ledger_entries})->>'debt_due_on'`,
};

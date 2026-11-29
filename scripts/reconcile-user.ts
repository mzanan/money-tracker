import { config } from "dotenv";
import { getTableName, sql, type SQL } from "drizzle-orm";
import type { SQLiteColumn, SQLiteTable } from "drizzle-orm/sqlite-core";

import { db } from "../src/lib/db";
import {
  ledger_accounts,
  ledger_entries,
  ledger_external_ids,
  ledger_revisions,
  ledger_transactions,
  recurring_payments,
  sheet_import_rows,
  sheet_imports,
  user,
} from "../src/lib/db/schema";
import { TENANT_TABLES } from "../src/lib/db/scope";

config({ path: ".env.local" });
config();

delete process.env.TURSO_EMBEDDED_REPLICA_PATH;

type Reference = {
  label: string;
  child: SQLiteTable;
  column: SQLiteColumn;
  parent: SQLiteTable;
  sameCurrency?: boolean;
  historical?: boolean;
};

const REFERENCES: Reference[] = [
  {
    label: "entry -> account",
    child: ledger_entries,
    column: ledger_entries.account_id,
    parent: ledger_accounts,
    sameCurrency: true,
  },
  {
    label: "entry -> transaction",
    child: ledger_entries,
    column: ledger_entries.transaction_id,
    parent: ledger_transactions,
  },
  {
    label: "revision -> transaction",
    child: ledger_revisions,
    column: ledger_revisions.transaction_id,
    parent: ledger_transactions,
  },
  {
    label: "external id -> transaction",
    child: ledger_external_ids,
    column: ledger_external_ids.transaction_id,
    parent: ledger_transactions,
  },
  {
    label: "transaction -> reminder",
    child: ledger_transactions,
    column: ledger_transactions.recurring_id,
    parent: recurring_payments,
  },
  {
    label: "sheet row -> sheet import",
    child: sheet_import_rows,
    column: sheet_import_rows.import_id,
    parent: sheet_imports,
  },
  {
    label: "sheet row -> matched transaction",
    child: sheet_import_rows,
    column: sheet_import_rows.matched_transaction_id,
    parent: ledger_transactions,
    historical: true,
  },
];

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

async function count(query: SQL): Promise<number> {
  const [row] = await db.all<{ n: number }>(query);
  return Number(row?.n ?? 0);
}

async function resolveUserId(value: string): Promise<string | null> {
  const field = value.includes("@") ? "email" : "id";
  const [row] = await db.all<{ id: string }>(sql`
    SELECT id FROM ${user} WHERE lower(${sql.identifier(field)}) = lower(${value})`);
  return row?.id ?? null;
}

async function referenceProblems(userId: string, ref: Reference) {
  const child = sql.identifier(getTableName(ref.child));
  const parent = sql.identifier(getTableName(ref.parent));
  const column = sql.identifier(ref.column.name);
  const owned = sql`c.user_id = ${userId} AND c.${column} IS NOT NULL`;
  const missing = await count(sql`
    SELECT count(*) AS n FROM ${child} c WHERE ${owned}
      AND NOT EXISTS (SELECT 1 FROM ${parent} p WHERE p.id = c.${column})`);
  const foreign = await count(sql`
    SELECT count(*) AS n FROM ${child} c WHERE ${owned}
      AND EXISTS (
        SELECT 1 FROM ${parent} p
        WHERE p.id = c.${column} AND p.user_id <> c.user_id)`);
  const currencyMismatch = ref.sameCurrency
    ? await count(sql`
        SELECT count(*) AS n FROM ${child} c WHERE ${owned}
          AND EXISTS (
            SELECT 1 FROM ${parent} p
            WHERE p.id = c.${column} AND p.user_id = c.user_id
              AND p.currency <> c.currency)`)
    : 0;
  return { missing, foreign, currencyMismatch };
}

async function ledgerProblems(userId: string) {
  const unbalanced = await count(sql`
    SELECT count(*) AS n FROM (
      SELECT transaction_id FROM ${ledger_entries} WHERE user_id = ${userId}
      GROUP BY transaction_id, currency HAVING sum(amount) <> 0)`);
  const empty = await count(sql`
    SELECT count(*) AS n FROM ${ledger_transactions} t
    WHERE t.user_id = ${userId}
      AND NOT EXISTS (
        SELECT 1 FROM ${ledger_entries} e WHERE e.transaction_id = t.id)`);
  return { unbalanced, empty };
}

async function assetBalances(userId: string) {
  return db.all<{ key: string; currency: string; total: number }>(sql`
    SELECT a.key AS key, a.currency AS currency, sum(e.amount) AS total
    FROM ${ledger_entries} e
    JOIN ${ledger_accounts} a ON a.id = e.account_id AND a.user_id = e.user_id
    WHERE e.user_id = ${userId} AND a.kind = 'asset'
    GROUP BY a.key, a.currency
    ORDER BY a.key, a.currency`);
}

async function foreignKeyViolations(
  userId: string,
): Promise<Map<string, number>> {
  const totals = new Map<string, number>();
  for (const table of TENANT_TABLES) {
    const name = getTableName(table);
    const rows = await db.all<{ rowid: number | null }>(
      sql`SELECT rowid FROM pragma_foreign_key_check(${name})`,
    );
    const rowids = rows.flatMap((row) =>
      row.rowid === null ? [] : [row.rowid],
    );
    if (rowids.length === 0) continue;
    const mine = await count(sql`
      SELECT count(*) AS n FROM ${sql.identifier(name)}
      WHERE user_id = ${userId} AND rowid IN (${sql.join(rowids, sql`, `)})`);
    if (mine > 0) totals.set(name, mine);
  }
  return totals;
}

async function main() {
  const value = argValue("--user");
  if (!value) {
    console.error("usage: tsx scripts/reconcile-user.ts --user <id|email>");
    process.exit(2);
  }
  const userId = await resolveUserId(value);
  if (!userId) {
    console.error(`no user matches ${value}`);
    process.exit(2);
  }
  console.log(`user ${userId}`);

  const failed: string[] = [];
  console.log("references owned by this user:");
  for (const ref of REFERENCES) {
    const { missing, foreign, currencyMismatch } = await referenceProblems(
      userId,
      ref,
    );
    const parts = [
      missing > 0 &&
        `${missing} missing${ref.historical ? " (deleted later, expected)" : ""}`,
      foreign > 0 && `${foreign} owned by another user`,
      currencyMismatch > 0 && `${currencyMismatch} with another currency`,
    ].filter(Boolean);
    console.log(
      `  ${ref.label}: ${parts.length === 0 ? "ok" : parts.join(", ")}`,
    );
    if (foreign + currencyMismatch > 0 || (!ref.historical && missing > 0)) {
      failed.push(ref.label);
    }
  }

  const ledger = await ledgerProblems(userId);
  console.log("ledger:");
  console.log(`  transactions not summing to zero: ${ledger.unbalanced}`);
  console.log(`  transactions without entries: ${ledger.empty}`);
  if (ledger.unbalanced > 0) failed.push("zero sum");
  if (ledger.empty > 0) failed.push("empty transactions");

  console.log("asset balances (minor units):");
  for (const row of await assetBalances(userId)) {
    console.log(`  ${row.key} ${row.currency}: ${row.total}`);
  }

  const violations = await foreignKeyViolations(userId);
  console.log("database foreign key check (this user's rows):");
  if (violations.size === 0) console.log("  ok");
  for (const [table, total] of violations) {
    console.log(`  ${table}: ${total} rows`);
    failed.push(`foreign keys ${table}`);
  }

  console.log(
    failed.length === 0 ? "RECON_OK" : `RECON_FAILED: ${failed.join("; ")}`,
  );
  process.exit(failed.length === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

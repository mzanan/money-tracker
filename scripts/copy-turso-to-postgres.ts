import { createClient, type Client, type InValue } from "@libsql/client";
import { config } from "dotenv";
import { getTableColumns, getTableName, is, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { PgTable } from "drizzle-orm/pg-core";
import { Pool } from "pg";

import * as schema from "../src/lib/db/schema";
import { chunk } from "../src/lib/arrays";

config({ path: ".env.local" });
config();

const apply = process.argv.includes("--apply");
const replace = process.argv.includes("--replace");

const SKIPPED = new Set(["verification"]);
const ORDER = [
  "user",
  "session",
  "account",
  "crypto_assets",
  "fx_rates_cache",
  "fx_rates_daily",
  "user_settings",
  "accounts",
  "locations",
  "recurring_payments",
  "ledger_accounts",
  "ledger_transactions",
  "ledger_entries",
  "ledger_revisions",
  "ledger_external_ids",
  "csv_import_locks",
  "sheet_import_layouts",
  "sheet_imports",
  "sheet_import_rows",
  "api_integrations",
  "usage_events",
];
const INSERT_BATCH = 500;

type Row = Record<string, unknown>;

class CopyRejected extends Error {}
class DryRunDone extends Error {}

function tablesInOrder(): PgTable[] {
  const all: unknown[] = Object.values(schema);
  const byName = new Map(
    all
      .filter((value): value is PgTable => is(value, PgTable))
      .map((table) => [getTableName(table), table]),
  );
  const unknown = [...byName.keys()].filter(
    (name) => !ORDER.includes(name) && !SKIPPED.has(name),
  );
  if (unknown.length > 0) {
    throw new Error(
      `Tables missing from the copy order: ${unknown.join(", ")}`,
    );
  }
  return ORDER.flatMap((name) => {
    const table = byName.get(name);
    return table ? [table] : [];
  });
}

function convert(columnType: string, value: unknown): unknown {
  if (value === null || value === undefined) return null;
  switch (columnType) {
    case "PgBoolean":
      return value === true || Number(value) === 1;
    case "PgTimestamp":
      return new Date(Number(value));
    case "PgJsonb":
      return typeof value === "string" ? JSON.parse(value) : value;
    case "PgBigInt53":
    case "PgInteger":
    case "PgDoublePrecision":
      return Number(value);
    default:
      return value;
  }
}

async function sourceRows(source: Client, table: PgTable): Promise<Row[]> {
  const columns = getTableColumns(table);
  const result = await source.execute(`SELECT * FROM "${getTableName(table)}"`);
  return result.rows.map((raw) => {
    const row: Row = {};
    for (const [key, column] of Object.entries(columns)) {
      row[key] = convert(column.columnType, raw[column.name] as InValue);
    }
    return row;
  });
}

async function sourceCounts(source: Client, tables: PgTable[]) {
  const counts = new Map<string, number>();
  for (const table of tables) {
    const name = getTableName(table);
    const result = await source.execute(`SELECT count(*) AS n FROM "${name}"`);
    counts.set(name, Number(result.rows[0]?.n ?? 0));
  }
  return counts;
}

const BALANCES = `
  SELECT e.user_id AS user_id, a.key AS key, a.currency AS currency, sum(e.amount) AS total
  FROM ledger_entries e JOIN ledger_accounts a ON a.id = e.account_id
  GROUP BY e.user_id, a.key, a.currency`;

function balanceMap(rows: Array<Record<string, unknown>>): Map<string, number> {
  return new Map(
    rows.map((row) => [
      `${row.user_id}|${row.key}|${row.currency}`,
      Number(row.total),
    ]),
  );
}

async function main() {
  const source = createClient({
    url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });
  const targetPool = new Pool({
    connectionString: process.env.DATABASE_URL_OWNER,
  });
  const target = drizzle(targetPool);
  const existing = await target.execute<{ n: number }>(
    sql`SELECT count(*)::int AS n FROM "user"`,
  );
  if ((existing.rows[0]?.n ?? 0) > 0 && !replace) {
    await targetPool.end();
    throw new Error(
      "Target database already has users; pass --replace to overwrite it",
    );
  }
  const tables = tablesInOrder();
  const before = await sourceCounts(source, tables);
  const sourceBalances = balanceMap(
    (await source.execute(BALANCES)).rows as unknown as Array<
      Record<string, unknown>
    >,
  );

  try {
    await target.transaction(async (tx) => {
      const names = tables
        .map((table) => `"${getTableName(table)}"`)
        .join(", ");
      await tx.execute(sql.raw(`TRUNCATE ${names} CASCADE`));
      for (const table of tables) {
        const rows = await sourceRows(source, table);
        for (const batch of chunk(rows, INSERT_BATCH)) {
          await tx.insert(table).values(batch);
        }
        console.log(`${getTableName(table)}: ${rows.length}`);
      }

      const problems: string[] = [];
      for (const table of tables) {
        const name = getTableName(table);
        const result = await tx.execute<{ n: number }>(
          sql.raw(`SELECT count(*)::int AS n FROM "${name}"`),
        );
        const copied = result.rows[0]?.n ?? 0;
        if (copied !== before.get(name)) {
          problems.push(
            `${name}: ${before.get(name)} in Turso, ${copied} copied`,
          );
        }
      }
      const targetBalances = balanceMap(
        (await tx.execute(sql.raw(BALANCES))).rows as Array<
          Record<string, unknown>
        >,
      );
      for (const key of new Set([
        ...sourceBalances.keys(),
        ...targetBalances.keys(),
      ])) {
        if (sourceBalances.get(key) !== targetBalances.get(key)) {
          problems.push(
            `balance ${key}: ${sourceBalances.get(key)} vs ${targetBalances.get(key)}`,
          );
        }
      }
      const unbalanced = await tx.execute<{ n: number }>(sql`
        SELECT count(*)::int AS n FROM (
          SELECT transaction_id FROM ledger_entries
          GROUP BY transaction_id, currency HAVING sum(amount) <> 0) t`);
      if ((unbalanced.rows[0]?.n ?? 0) > 0) {
        problems.push(
          `${unbalanced.rows[0]?.n} transactions not summing to zero`,
        );
      }
      const after = await sourceCounts(source, tables);
      for (const [name, total] of after) {
        if (total !== before.get(name)) {
          problems.push(`${name} changed in Turso during the copy`);
        }
      }

      if (problems.length > 0) {
        throw new CopyRejected(problems.join("\n"));
      }
      console.log(`${sourceBalances.size} balances match, every count matches`);
      if (!apply) throw new DryRunDone();
    });
    console.log("COPY_COMMITTED");
  } catch (error) {
    if (error instanceof DryRunDone) {
      console.log("COPY_DRY_RUN_OK (rolled back)");
    } else if (error instanceof CopyRejected) {
      console.log(error.message);
      console.log("COPY_FAILED (rolled back)");
      process.exitCode = 1;
    } else {
      throw error;
    }
  } finally {
    source.close();
    await targetPool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

import { eq, getTableName, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { pool } from "./index";
import {
  findUserIdByCalendarToken,
  insertAnonymousUsageEvent,
} from "./preAuth";
import { runtimeRoleProblems } from "./runtimeRole";
import * as schema from "./schema";
import { forUser, TENANT_TABLES } from "./scope";
import { USER_SETTING } from "./userContext";

const ownerPool = new Pool({
  connectionString: process.env.DATABASE_URL_OWNER,
});
const owner = drizzle(ownerPool, { schema });
const appPool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 1,
});
const app = drizzle(appPool, { schema });

const A = "rls-a";
const B = "rls-b";
const TABLE_NAMES = TENANT_TABLES.map((table) => getTableName(table));

async function countAs(
  userId: string | null,
  table: string,
  where = sql``,
): Promise<number> {
  return app.transaction(async (tx) => {
    if (userId) {
      await tx.execute(
        sql`SELECT set_config(${USER_SETTING}, ${userId}, true)`,
      );
    }
    const result = await tx.execute<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM ${sql.identifier(table)} ${where}`,
    );
    return result.rows[0]?.n ?? 0;
  });
}

async function seed(userId: string, marker: string) {
  const scope = forUser(userId);
  await scope.insert(schema.user_settings, {
    base_currency: "USD",
    currencies: ["USD"],
    calendar_token: `${marker}-calendar`,
  });
  await scope.insert(schema.ledger_accounts, [
    {
      id: `${marker}-asset`,
      kind: "asset",
      key: "wise",
      name: "wise",
      currency: "USD",
    },
    {
      id: `${marker}-food`,
      kind: "expense",
      key: "food",
      name: "food",
      currency: "USD",
    },
  ]);
  await scope.insert(schema.recurring_payments, {
    id: `${marker}-rent`,
    label: "rent",
    frequency: "MONTHLY",
    next_due_on: "2026-12-01",
  });
  await scope.insert(schema.ledger_transactions, {
    id: `${marker}-tx`,
    occurred_on: "2026-11-01",
    occurred_at: "2026-11-01T00:00:00.000Z",
    recurring_id: `${marker}-rent`,
  });
  await scope.insert(schema.ledger_entries, [
    {
      transaction_id: `${marker}-tx`,
      account_id: `${marker}-asset`,
      currency: "USD",
      role: "amount",
      amount: -9_000_000_000,
      occurred_on: "2026-11-01",
    },
    {
      transaction_id: `${marker}-tx`,
      account_id: `${marker}-food`,
      currency: "USD",
      role: "amount",
      amount: 9_000_000_000,
      occurred_on: "2026-11-01",
    },
  ]);
}

beforeAll(async () => {
  const now = new Date();
  for (const id of [A, B]) {
    await owner.insert(schema.user).values({
      id,
      email: `${id}@test.local`,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
  }
  await seed(A, "RLS_A");
  await seed(B, "RLS_B");
});

afterAll(async () => {
  await appPool.end();
  await ownerPool.end();
  await pool().end();
});

describe("row level security", () => {
  it("is enabled with an owner policy on every tenant table", async () => {
    const result = await owner.execute<{
      table: string;
      rls: boolean;
      policies: number;
    }>(sql`
      SELECT c.relname AS table, c.relrowsecurity AS rls,
        (SELECT count(*)::int FROM pg_policies p
          WHERE p.tablename = c.relname AND 'app_rw' = ANY (p.roles)) AS policies
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r'`);
    const byName = new Map(result.rows.map((row) => [row.table, row]));
    for (const name of TABLE_NAMES) {
      expect(byName.get(name)?.rls, name).toBe(true);
      expect(byName.get(name)?.policies ?? 0, name).toBeGreaterThan(0);
    }
  });

  it("shows no rows to a query without a user", async () => {
    for (const name of TABLE_NAMES) {
      expect(await countAs(null, name), name).toBe(0);
    }
  });

  it("shows only the user's own rows without the code filter", async () => {
    for (const name of TABLE_NAMES) {
      const foreign = await countAs(
        A,
        name,
        sql`WHERE user_id IS DISTINCT FROM ${A}`,
      );
      expect(foreign, name).toBe(0);
    }
    expect(await countAs(A, "ledger_entries")).toBe(2);
  });

  it("rejects writing a row for another user", async () => {
    const write = app.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config(${USER_SETTING}, ${A}, true)`);
      await tx.insert(schema.recurring_payments).values({
        user_id: B,
        label: "planted",
        frequency: "MONTHLY",
        next_due_on: "2026-12-01",
      });
    });
    await expect(write).rejects.toThrow();
    const moved = app.transaction(async (tx) => {
      await tx.execute(sql`SELECT set_config(${USER_SETTING}, ${A}, true)`);
      return tx
        .update(schema.recurring_payments)
        .set({ user_id: B })
        .where(eq(schema.recurring_payments.id, "RLS_A-rent"));
    });
    await expect(moved).rejects.toThrow();
  });

  it("does not leak the user to the next query on the same connection", async () => {
    expect(await countAs(A, "ledger_entries")).toBe(2);
    const after = await app.execute<{ n: number }>(
      sql`SELECT count(*)::int AS n FROM ledger_entries`,
    );
    expect(after.rows[0]?.n).toBe(0);
  });

  it("keeps the runtime role isolated and flags the owner", async () => {
    expect(await runtimeRoleProblems()).toEqual([]);
    expect(await runtimeRoleProblems(owner)).not.toEqual([]);
  });
});

describe("paths without a user", () => {
  it("finds the calendar owner by token only", async () => {
    expect(await findUserIdByCalendarToken("RLS_A-calendar")).toBe(A);
    expect(await findUserIdByCalendarToken("missing")).toBeNull();
  });

  it("logs an anonymous usage event without reading any", async () => {
    await insertAnonymousUsageEvent({
      event: "chat_message",
      detail: null,
      country: "VN",
    });
    expect(await countAs(null, "usage_events")).toBe(0);
  });
});

describe("schema on Postgres", () => {
  it("stores amounts beyond the 32-bit range", async () => {
    const rows = await forUser(A).selectFrom(
      schema.ledger_entries,
      eq(schema.ledger_entries.transaction_id, "RLS_A-tx"),
    );
    expect(rows.map((row) => row.amount).sort((a, b) => a - b)).toEqual([
      -9_000_000_000, 9_000_000_000,
    ]);
  });

  it("clears only the reminder link when a reminder is deleted", async () => {
    await forUser(B).delete(
      schema.recurring_payments,
      eq(schema.recurring_payments.id, "RLS_B-rent"),
    );
    const [tx] = await forUser(B).selectFrom(
      schema.ledger_transactions,
      eq(schema.ledger_transactions.id, "RLS_B-tx"),
    );
    expect(tx?.recurring_id).toBeNull();
    expect(tx?.user_id).toBe(B);
  });

  it("rejects a reminder link to another user's reminder", async () => {
    await expect(
      forUser(A).update(
        schema.ledger_transactions,
        { recurring_id: "RLS_B-rent" },
        eq(schema.ledger_transactions.id, "RLS_A-tx"),
      ),
    ).rejects.toThrow();
  });
});

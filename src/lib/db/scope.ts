import { sql, and, Column, eq, is, type SQL } from "drizzle-orm";
import type {
  PgInsertValue,
  PgUpdateSetSource,
  SelectedFields,
} from "drizzle-orm/pg-core";

import type { standardEntries } from "./ledgerEntries";
import { db, type Database, type DbTx } from "./index";
import {
  accounts,
  api_integrations,
  crypto_assets,
  csv_import_locks,
  fx_rates_cache,
  fx_rates_daily,
  debt_reminders,
  emergency_reserves,
  emergency_spending,
  ledger_accounts,
  ledger_debts,
  ledger_debt_dues,
  ledger_entries,
  ledger_external_ids,
  ledger_revisions,
  ledger_transactions,
  locations,
  manual_submissions,
  recurring_payments,
  sheet_import_layouts,
  sheet_import_rows,
  sheet_imports,
  usage_events,
  user_settings,
} from "./schema";
import { USER_SETTING, databaseForUser, enterUserContext } from "./userContext";
import { withoutNul } from "@/lib/text";

type Executor = Database | DbTx;

export const TENANT_TABLES = [
  accounts,
  api_integrations,
  csv_import_locks,
  debt_reminders,
  emergency_reserves,
  emergency_spending,
  ledger_accounts,
  ledger_debts,
  ledger_debt_dues,
  ledger_entries,
  ledger_external_ids,
  ledger_revisions,
  ledger_transactions,
  locations,
  manual_submissions,
  recurring_payments,
  sheet_import_layouts,
  sheet_import_rows,
  sheet_imports,
  usage_events,
  user_settings,
] as const;

export type TenantTable =
  | (typeof TENANT_TABLES)[number]
  | typeof standardEntries;

export const SHARED_TABLES = [
  crypto_assets,
  fx_rates_cache,
  fx_rates_daily,
] as const;

export type SharedTable = (typeof SHARED_TABLES)[number];

type OwnedInsert<T extends TenantTable> = Omit<T["$inferInsert"], "user_id">;

type OwnedSet<T extends TenantTable> = Omit<PgUpdateSetSource<T>, "user_id">;

const JOIN_METHODS = new Set([
  "innerJoin",
  "leftJoin",
  "rightJoin",
  "fullJoin",
  "crossJoin",
]);

function fromTable(table: TenantTable | SharedTable): never {
  return table as never;
}

function owns(table: TenantTable, userId: string): SQL {
  return eq(table.user_id, userId);
}

function ownerColumn(table: unknown): Column | null {
  if (typeof table !== "object" || table === null) return null;
  const column = (table as Record<string, unknown>).user_id;
  return is(column, Column) ? column : null;
}

function assertNoOwnerChange(set: object) {
  if (Object.hasOwn(set, "user_id")) {
    throw new Error("A scoped write cannot change user_id");
  }
}

function guarded<B extends object>(
  builder: B,
  ownerFilter: (column: Column) => SQL,
): B {
  return new Proxy(builder, {
    get(target, prop) {
      const value: unknown = Reflect.get(target, prop, target);
      if (prop === "$dynamic") {
        throw new Error("Scoped queries cannot be made dynamic");
      }
      if (typeof value !== "function") return value;
      if (typeof prop === "string" && JOIN_METHODS.has(prop)) {
        return (table: unknown, on?: SQL) => {
          const column = ownerColumn(table);
          const condition = column ? and(on, ownerFilter(column)) : on;
          return guarded(value.call(target, table, condition), ownerFilter);
        };
      }
      if (prop === "onConflictDoUpdate") {
        return (config: { set: object }) => {
          assertNoOwnerChange(config.set);
          return guarded(value.call(target, config), ownerFilter);
        };
      }
      return (...args: unknown[]) => {
        const result: unknown = value.apply(target, args);
        return result === target ? guarded(target, ownerFilter) : result;
      };
    },
  });
}

function withOwner<T extends TenantTable>(
  values: OwnedInsert<T>,
  userId: string,
): PgInsertValue<T> {
  return { ...withoutNul(values), user_id: userId } as PgInsertValue<T>;
}

function scopeFor(userId: string, executor: Executor) {
  const scoped = <B extends object>(builder: B) =>
    guarded(builder, (column) => eq(column, userId));
  return {
    userId,
    shared: () => shared(executor),
    hasDebtReminders: async () => {
      const result = await executor.execute<{ ready: boolean }>(
        sql`select to_regclass('public.debt_reminders') is not null as ready`,
      );
      return result.rows[0].ready;
    },
    owns: (table: TenantTable) => owns(table, userId),
    selectFrom: <T extends TenantTable>(table: T, where?: SQL) =>
      scoped(
        executor
          .select()
          .from<T>(fromTable(table))
          .where(and(owns(table, userId), where)),
      ),
    select: <F extends SelectedFields>(fields: F) => ({
      from: <T extends TenantTable>(table: T, where?: SQL) =>
        scoped(
          executor
            .select(fields)
            .from<T>(fromTable(table))
            .where(and(owns(table, userId), where)),
        ),
    }),
    selectDistinct: <F extends SelectedFields>(fields: F) => ({
      from: <T extends TenantTable>(table: T, where?: SQL) =>
        scoped(
          executor
            .selectDistinct(fields)
            .from<T>(fromTable(table))
            .where(and(owns(table, userId), where)),
        ),
    }),
    insert: <T extends TenantTable>(
      table: T,
      values: OwnedInsert<T> | OwnedInsert<T>[],
    ) => {
      const query = executor.insert(table);
      return scoped(
        Array.isArray(values)
          ? query.values(values.map((value) => withOwner(value, userId)))
          : query.values(withOwner(values, userId)),
      );
    },
    update: <T extends TenantTable>(
      table: T,
      set: OwnedSet<T>,
      where?: SQL,
    ) => {
      assertNoOwnerChange(set);
      return scoped(
        executor
          .update(table)
          .set(withoutNul(set) as PgUpdateSetSource<T>)
          .where(and(owns(table, userId), where)),
      );
    },
    delete: <T extends TenantTable>(table: T, where?: SQL) =>
      scoped(executor.delete(table).where(and(owns(table, userId), where))),
  };
}

export type UserScope = ReturnType<typeof scopeFor> & {
  transaction: <R>(run: (scope: UserScope) => Promise<R>) => Promise<R>;
  atomic: <R>(run: (scope: UserScope) => Promise<R>) => Promise<R>;
};

function buildScope(
  userId: string,
  executor: Executor,
  inTransaction: boolean,
): UserScope {
  const scope: UserScope = {
    ...scopeFor(userId, executor),
    transaction: (run) =>
      inTransaction
        ? executor.transaction((tx) => run(buildScope(userId, tx, true)))
        : db.transaction(async (tx) => {
            await enterUserContext(tx, userId);
            return run(buildScope(userId, tx, true));
          }),
    atomic: (run) => (inTransaction ? run(scope) : scope.transaction(run)),
  };
  return scope;
}

export function forUser(userId: string) {
  if (!userId) throw new Error("forUser requires a user id");
  return {
    ...buildScope(userId, databaseForUser(userId), false),
    snapshot: <R>(run: (scope: UserScope) => Promise<R>) =>
      db.transaction(
        async (tx) => {
          await tx.execute(
            sql`select set_config(${USER_SETTING},${userId},true)`,
          );
          return run(buildScope(userId, tx, true));
        },
        { isolationLevel: "repeatable read", accessMode: "read only" },
      ),
  };
}

export function shared(executor: Executor = db) {
  const unowned = <B extends object>(builder: B) =>
    guarded(builder, () => {
      throw new Error("Join per-user tables through forUser()");
    });
  return {
    selectFrom: <T extends SharedTable>(table: T) =>
      unowned(executor.select().from<T>(fromTable(table))),
    select: <F extends SelectedFields>(fields: F) => ({
      from: <T extends SharedTable>(table: T) =>
        unowned(executor.select(fields).from<T>(fromTable(table))),
    }),
    insert: <T extends SharedTable>(table: T) => executor.insert(table),
    update: <T extends SharedTable>(table: T) => executor.update(table),
    delete: <T extends SharedTable>(table: T) => executor.delete(table),
  };
}

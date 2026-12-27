import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";

import { getLedgerData } from "@/lib/data/ledgerMovements";
import {
  deleteLedgerTransactions,
  getLedgerRecord,
  postLedgerTransaction,
} from "@/lib/data/ledgerWrites";
import { monthlyLedger } from "@/lib/data/monthlyLedger";
import { flowLines } from "@/lib/ledger/builders";
import { emptyDraft } from "@/lib/ledger/posting";
import { scaleResolver } from "@/lib/ledger/scale";

import { pool } from "./index";
import { user } from "./schema";
import { forUser } from "./scope";

const owner = new Pool({ connectionString: process.env.DATABASE_URL_OWNER });
const id = "ledger-compatibility";
const day = "2026-12-27";

beforeAll(async () => {
  await drizzle(owner)
    .insert(user)
    .values({
      id,
      email: id + "@test.local",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
});

afterAll(async () => {
  await owner.end();
  await pool().end();
});

it("can save, read, edit and delete an expense without the debt column", async () => {
  const scope = forUser(id);
  const draft = {
    ...emptyDraft(day),
    lines: flowLines({
      kind: "expense",
      source: "manual",
      money: { currency: "USD", amount: 10 },
      occurredOn: day,
      scaleOf: scaleResolver([]),
    }),
  };
  const result = await owner.query(
    "SELECT current_database() AS db, EXISTS (SELECT FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'ledger_entries' AND column_name = 'debt_due_on') AS migrated",
  );
  expect(result.rows[0].db).toBe("money_tracker_test");
  const { migrated } = result.rows[0];
  if (migrated)
    await owner.query(
      "ALTER TABLE ledger_entries RENAME COLUMN debt_due_on TO hidden_due_on",
    );
  try {
    const tx = await postLedgerTransaction(scope, draft);
    expect((await monthlyLedger(id, day, "2026-12")).movements).toHaveLength(1);
    expect((await getLedgerData(id, day)).movements).toHaveLength(1);
    await postLedgerTransaction(
      scope,
      { ...draft, note: "Lunch" },
      { replaceId: tx },
    );
    expect((await getLedgerRecord(scope, tx))?.draft.note).toBe("Lunch");
    expect(await deleteLedgerTransactions(scope, [tx])).toBe(1);
    expect(await getLedgerRecord(scope, tx)).toBeNull();
  } finally {
    if (migrated)
      await owner.query(
        "ALTER TABLE ledger_entries RENAME COLUMN hidden_due_on TO debt_due_on",
      );
  }
});

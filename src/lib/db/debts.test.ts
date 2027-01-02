import {
  createTransaction,
  updateTransaction,
} from "@/lib/actions/transactions";
import { recurring_payments } from "./schema";
import {
  getReminderPayOptions,
  markReminderPaid,
  stopReminder,
} from "@/lib/actions/reminders";
import { insertReminder, getReminder } from "@/lib/data/reminders";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import {
  linkDebtReminder,
  unlinkDebtReminder,
  createDebt,
  listDebts,
  recordDebtPayment,
  registerNextDebtDue,
} from "@/lib/actions/debts";
import {
  deleteLedgerTransactions,
  getLedgerRecordsBetween,
  postLedgerTransaction,
} from "@/lib/data/ledgerWrites";
import {
  finishSheetImport,
  startSheetImport,
  importSheetChunk,
  undoSheetImportAction,
} from "@/lib/actions/sheetImportLog";
import { checkSheetRows } from "@/lib/actions/sheetImport";
import { getLastImportDate, importCsvRows } from "@/lib/actions/csvImport";
import { skippedRowLog } from "@/lib/sheetImport/log";
import { isRowSelected } from "@/lib/sheetImport/selection";
import { deleteAccountBySource } from "@/lib/data/accounts";
import { historyPage } from "@/lib/data/historyPage";
import { filterTransactionSummaries } from "@/lib/assistantStats";
import { movementType } from "@/lib/ledger/movements";
import { isBudgetShiftable, timeEditLocked } from "@/lib/ledger/edits";
import { rowFacts } from "@/lib/ledger/rowFacts";
import { transactionDetail } from "@/lib/transactionDetail";
import { pool } from "@/lib/db";
import {
  accounts,
  crypto_assets,
  ledger_debts,
  ledger_entries,
  ledger_revisions,
  ledger_transactions,
  user,
} from "@/lib/db/schema";
import { forUser, type UserScope } from "@/lib/db/scope";
import { emptyDraft } from "@/lib/ledger/posting";
import { flowLines } from "@/lib/ledger/builders";
import { storageScale } from "@/lib/constants/currencies";
import { periodTotals, scopeBalance } from "@/lib/ledger/scope";
import { debtReminderSchema, type OpenDebt } from "@/lib/schemas/debt";
import {
  debtBalances,
  openDebt,
  payDebt,
  setNextDebtDue,
} from "@/lib/data/debts";

const session = vi.hoisted(() => ({ id: "debt-owner" as string | null }));
vi.mock("@/lib/session", () => ({
  getUser: async () => (session.id ? { id: session.id } : null),
}));
vi.mock("@/lib/preferences.server", () => ({
  userToday: async () => "2027-01-05",
}));
vi.mock("@/lib/rates", () => ({ getRates: async () => ({ rates: null }) }));
vi.mock("@/lib/ai/duplicateJudge", () => ({
  judgeAllDuplicates: async () => new Set(),
}));
vi.mock("@/lib/ai/sheetRecipe", () => ({ proposeSheetRecipe: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const owner = new Pool({ connectionString: process.env.DATABASE_URL_OWNER });
const db = drizzle(owner);
const day = "2026-12-27";
const due = { on: "2027-01-05", amount: 100 };

function opening(overrides: Partial<OpenDebt> = {}) {
  return {
    requestId: crypto.randomUUID(),
    creditor: "Computer store",
    balance: 1000,
    currency: "USD",
    openedOn: day,
    nextDue: due,
    ...overrides,
  };
}

function payment(debtId: string, principal = 40, currency = "USD") {
  return {
    requestId: crypto.randomUUID(),
    debtId,
    currency,
    principal,
    occurredOn: day,
    source: "manual",
  };
}

async function tenant(id: string = crypto.randomUUID()) {
  await db.insert(user).values({
    id,
    email: id + "@test.local",
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return forUser(id);
}

beforeAll(async () => {
  await db
    .insert(crypto_assets)
    .values({ code: "USDT", name: "Tether", scale: 6 })
    .onConflictDoNothing();
  await tenant("debt-owner");
});
afterAll(async () => {
  await owner.end();
  await pool().end();
});

it("loads five simultaneous debt lists on a cold start", async () => {
  const results = await Promise.all(
    Array.from({ length: 5 }, () => listDebts()),
  );
  for (const result of results) expect(result).toEqual({ ok: true, data: [] });
});

it("books one partial payment and updates both balances exactly once", async () => {
  const scope = forUser("debt-owner");
  const input = opening();
  const first = await createDebt(input);
  if (!first.ok || !first.data) throw new Error(JSON.stringify(first));
  const id = first.data.id;
  expect(
    await createDebt({ ...input, requestId: input.requestId.toUpperCase() }),
  ).toEqual(first);
  const partial = payment(id);
  const [a, b] = await Promise.all([
    recordDebtPayment(partial),
    recordDebtPayment({
      ...partial,
      requestId: partial.requestId.toUpperCase(),
      debtId: id.toUpperCase(),
    }),
  ]);
  expect(a.ok).toBe(true);
  expect(b).toEqual(a);
  expect(await createDebt(input)).toEqual(first);
  expect(await createDebt({ ...input, balance: 900 })).toMatchObject({
    ok: false,
  });
  expect(await recordDebtPayment({ ...partial, principal: 41 })).toMatchObject({
    ok: false,
  });
  expect(await listDebts()).toMatchObject({
    ok: true,
    data: [
      {
        id,
        balance: 960,
        starting: 1000,
        paid: 40,
        history: [{ on: day, amount: 40 }],
        nextDue: { ...due, amount: 60 },
      },
    ],
  });
  const records = await getLedgerRecordsBetween(scope, day, day);
  const movements = records.map((r) => r.movement);
  expect(movements).toHaveLength(2);
  expect(periodTotals(movements, "all", "USD", {})).toEqual({
    income: 0,
    expense: 0,
    net: 0,
  });
  expect(scopeBalance(movements, "all", "USD", {}, day, new Set())).toBe(-40);
  expect(await recordDebtPayment(payment(id, 60))).toMatchObject({ ok: true });
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 900, nextDue: null },
  ]);
});

it("keeps a missing opening unknown after payment and explicit zero settled", async () => {
  const scope = await tenant();
  const unknown = await openDebt(scope, opening({ balance: null }));
  const zero = await openDebt(scope, opening({ balance: 0, nextDue: null }));
  await payDebt(scope, payment(unknown));
  await expect(payDebt(scope, payment(zero))).rejects.toThrow(/exceeds/);
  expect(await debtBalances(scope)).toMatchObject([
    {
      id: unknown,
      balance: null,
      starting: null,
      paid: 40,
      history: [{ amount: 40 }],
      nextDue: { ...due, amount: 60 },
    },
    { id: zero, balance: 0, nextDue: null },
  ]);
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(1);
});

it("orders known dates first and never treats a missing installment amount as zero", async () => {
  const scope = await tenant();
  const last = await openDebt(scope, opening({ nextDue: null }));
  const second = await openDebt(scope, opening());
  const first = await openDebt(
    scope,
    opening({ nextDue: { on: day, amount: null } }),
  );
  await payDebt(scope, payment(first));
  expect(await debtBalances(scope)).toMatchObject([
    { id: first, nextDue: { on: day, amount: null } },
    { id: second, nextDue: due },
    { id: last, nextDue: null },
  ]);
});

it("serializes competing payments and rolls back a failed write", async () => {
  const scope = await tenant();
  const id = await openDebt(scope, opening());
  const results = await Promise.allSettled([
    payDebt(scope, payment(id, 700)),
    payDebt(scope, payment(id, 700)),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  await expect(
    scope.transaction(async (tx) => {
      await payDebt(tx, payment(id, 100));
      throw new Error("rollback");
    }),
  ).rejects.toThrow("rollback");
  expect(await debtBalances(scope)).toMatchObject([{ balance: 300 }]);
  await payDebt(scope, payment(id, 300));
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 0, nextDue: null },
  ]);
});

it("rejects a foreign debt, held funds, mismatched accounts, dates and currencies", async () => {
  const a = await tenant();
  const b = await tenant();
  const id = await openDebt(a, opening());
  expect(await debtBalances(b)).toEqual([]);
  expect(
    await b.selectFrom(ledger_debts, eq(ledger_debts.account_id, id)),
  ).toEqual([]);
  await expect(payDebt(b, payment(id))).rejects.toThrow();
  await a.insert(accounts, [
    { source: "bank", label: "Bank", currency: "EUR" },
    { source: "loan", label: "Loan", purpose: "loan" },
  ]);
  for (const source of ["bank", "loan", "missing", "bybit"]) {
    await expect(payDebt(a, { ...payment(id), source })).rejects.toThrow();
  }
  await expect(payDebt(a, payment(id, 40, "EUR"))).rejects.toThrow();
  await expect(
    payDebt(a, { ...payment(id), occurredOn: "2026-12-26" }),
  ).rejects.toThrow();
  expect(await debtBalances(a)).toMatchObject([{ balance: 1000 }]);
});

it.each([
  ["VND", 10000000000, 1, 0.1],
  ["USDT", 0.123456, 0.000001, 0.0000001],
  ["USD", 10.01, 0.01, 0.001],
] as const)(
  "preserves %s precision",
  async (currency, balance, principal, bad) => {
    const scope = await tenant();
    const input = opening({ currency, balance, nextDue: null });
    await expect(openDebt(scope, { ...input, balance: bad })).rejects.toThrow();
    const id = await openDebt(scope, input);
    await expect(payDebt(scope, payment(id, bad, currency))).rejects.toThrow();
    await payDebt(scope, payment(id, principal, currency));
    expect((await debtBalances(scope))[0].balance).toBeCloseTo(
      balance - principal,
      7,
    );
  },
);

it("checks inputs, time and session before writing", async () => {
  const input = opening();
  for (const invalid of [
    { balance: -1 },
    { balance: 0 },
    { balance: 1e18 },
    { openedOn: "2027-01-06" },
    { openedOn: "2026-02-30" },
    { currency: "XXX" },
    { creditor: " " },
  ]) {
    expect(await createDebt({ ...input, ...invalid })).toMatchObject({
      ok: false,
    });
  }
  expect(
    await recordDebtPayment(payment(crypto.randomUUID(), 0)),
  ).toMatchObject({ ok: false });
  session.id = null;
  try {
    expect(await listDebts()).toEqual({
      ok: false,
      error: "Not authenticated",
    });
    expect(await createDebt(input)).toMatchObject({ ok: false });
    expect(await recordDebtPayment(payment(crypto.randomUUID()))).toMatchObject(
      { ok: false },
    );
  } finally {
    session.id = "debt-owner";
  }
});

it("protects both debt entries from generic edits and preserves ordinary expense edits", async () => {
  const scope = await tenant();
  const id = await openDebt(scope, opening());
  const payId = await payDebt(scope, payment(id));
  const expense = {
    ...emptyDraft(day),
    lines: flowLines({
      source: "manual",
      kind: "expense",
      money: { currency: "USD", amount: 40 },
      occurredOn: day,
      scaleOf: storageScale,
    }),
  };
  const other = await postLedgerTransaction(scope, expense);
  await postLedgerTransaction(
    scope,
    { ...expense, note: "Coffee" },
    { replaceId: other },
  );
  await expect(
    postLedgerTransaction(scope, expense, { replaceId: payId }),
  ).rejects.toThrow(/Debt entries/);
  await expect(
    postLedgerTransaction(scope, expense, {
      replaceId: payId,
      debtEntryId: (await paymentEntry(scope, payId)).id,
    }),
  ).rejects.toThrow(/changed/);
  const [start] = (await scope.selectFrom(ledger_transactions)).filter(
    (row) => row.id !== payId && row.id !== other,
  );
  await expect(
    deleteLedgerTransactions(scope, [other, start.id]),
  ).rejects.toThrow(/Debt entries/);
  expect(await deleteLedgerTransactions(scope, [other])).toBe(1);
  expect(await debtBalances(scope)).toMatchObject([{ id, balance: 960 }]);
});

it("uses a real source and keeps isolated requests independent across owners", async () => {
  const a = await tenant();
  const b = await tenant();
  const data = opening();
  const [first, second] = await Promise.all([
    openDebt(a, data),
    openDebt(b, data),
  ]);
  expect(first).not.toBe(second);
  await a.insert(accounts, { source: "bank", label: "Bank", currency: "USD" });
  const input = { ...payment(first), source: "bank" };
  await payDebt(a, input);
  await expect(payDebt(b, { ...input, debtId: second })).rejects.toThrow(
    "Invalid payment account",
  );
  await payDebt(b, {
    ...input,
    debtId: second,
    source: "manual",
    principal: 100,
  });
  expect(await debtBalances(a)).toMatchObject([{ id: first, balance: 960 }]);
  expect(await debtBalances(b)).toMatchObject([{ id: second, balance: 900 }]);
});

it("rejects another owner's account in the database even outside the scoped query", async () => {
  const a = await tenant();
  const b = await tenant();
  const id = await openDebt(a, opening());
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_id', $1, true)", [
      b.userId,
    ]);
    expect(
      (
        await client.query(
          "SELECT account_id FROM ledger_debts WHERE account_id = $1",
          [id],
        )
      ).rows,
    ).toEqual([]);
    await expect(
      client.query(
        "UPDATE ledger_debts SET user_id = $1 WHERE account_id = $2",
        [b.userId, id],
      ),
    ).resolves.toMatchObject({ rowCount: 0 });
  } finally {
    await client.query("ROLLBACK");
    client.release();
  }
});

it("corrects principal in place, reopens the installment and keeps one revision on retry", async () => {
  const scope = await tenant();
  const id = await openDebt(scope, opening());
  const original = payment(id, 100);
  const transactionId = await payDebt(scope, original);
  const entry = await paymentEntry(scope, transactionId);
  const paymentTime = async () => {
    const [row] = await scope.selectFrom(
      ledger_transactions,
      eq(ledger_transactions.id, transactionId),
    );
    return row.occurred_at;
  };
  const originalTime = await paymentTime();
  const [debt] = await debtBalances(scope);
  const [history] = debt.history;
  expect(history).toMatchObject({
    id: entry.id,
    amount: 100,
    on: day,
    correction: {
      requestId: original.requestId,
      source: original.source,
    },
  });
  const update = {
    ...original,
    ...history.correction,
    replacesEntryId: history.id,
    expectedBalance: debt.balance,
    principal: 40,
  };
  await expect(
    payDebt(scope, { ...update, expectedBalance: 950 }),
  ).rejects.toThrow("Balance changed");
  expect(await payDebt(scope, update)).toBe(transactionId);
  expect(await payDebt(scope, update)).toBe(transactionId);
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 960, nextDue: { ...due, amount: 60 } },
  ]);
  expect(await paymentTime()).toBe(originalTime);
  const rows = await getLedgerRecordsBetween(scope, day, day);
  const movements = rows.map((r) => r.movement);
  expect(movements).toHaveLength(2);
  expect(scopeBalance(movements, "all", "USD", {}, day, new Set())).toBe(-40);
  expect(periodTotals(movements, "all", "USD", {}).expense).toBe(0);
  expect(await scope.selectFrom(ledger_revisions)).toMatchObject([
    {
      transaction_id: transactionId,
      snapshot: {
        entries: expect.arrayContaining([
          expect.objectContaining({ id: entry.id, amount: 10000 }),
        ]),
      },
    },
  ]);
  await expect(payDebt(scope, original)).rejects.toThrow(/already used/);
  await expect(payDebt(scope, { ...update, principal: 5 })).rejects.toThrow(
    /changed/,
  );
});

async function paymentEntry(scope: UserScope, transactionId: string) {
  const entries = await scope.selectFrom(
    ledger_entries,
    eq(ledger_entries.transaction_id, transactionId),
  );
  return entries.find((e) => e.amount > 0)!;
}

it("serializes corrections and refuses overpayment, missing requests and reassignment", async () => {
  const scope = await tenant();
  const first = await openDebt(scope, opening());
  const second = await openDebt(scope, opening());
  const original = payment(first, 200);
  const id = await payDebt(scope, original);
  await payDebt(scope, payment(first, 700));
  const edit = {
    ...original,
    replacesEntryId: (await paymentEntry(scope, id)).id,
  };
  await expect(payDebt(scope, { ...edit, principal: 301 })).rejects.toThrow(
    /exceeds/,
  );
  await expect(
    payDebt(scope, { ...edit, requestId: crypto.randomUUID() }),
  ).rejects.toThrow(/not found/);
  await expect(payDebt(scope, { ...edit, debtId: second })).rejects.toThrow(
    /changed/,
  );
  await expect(payDebt(await tenant(), edit)).rejects.toThrow(/Invalid/);
  const outcomes = await Promise.allSettled(
    [100, 300].map((principal) => payDebt(scope, { ...edit, principal })),
  );
  expect(outcomes.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(await scope.selectFrom(ledger_revisions)).toHaveLength(1);
  expect(
    (await debtBalances(scope)).find((d) => d.id === second)?.balance,
  ).toBe(1000);
});

it("keeps the next date across corrections to a previous installment", async () => {
  const scope = await tenant();
  const input = opening();
  const debtId = await openDebt(scope, input);
  const first = payment(debtId, 100);
  const id = await payDebt(scope, first);
  const next = { debtId, on: "2027-02-05", amount: 90, currency: "USD" };
  await setNextDebtDue(scope, next);
  expect(await openDebt(scope, input)).toBe(debtId);
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 900, nextDue: { on: next.on, amount: 90 } },
  ]);
  await payDebt(scope, {
    ...first,
    principal: 40,
    replacesEntryId: (await paymentEntry(scope, id)).id,
  });
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 960, nextDue: { on: due.on, amount: 60 } },
  ]);
  await payDebt(scope, payment(debtId, 70));
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 890, nextDue: { on: next.on, amount: 80 } },
  ]);
  await payDebt(scope, payment(debtId, 80));
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 810, nextDue: null },
  ]);
});

it("adds only one explicit installment at a time and isolates accounts", async () => {
  const scope = await tenant();
  const debtId = await openDebt(scope, opening());
  const next = { debtId, on: "2027-02-05", amount: 90, currency: "USD" };
  await expect(setNextDebtDue(scope, next)).rejects.toThrow(/previous/);
  await payDebt(scope, payment(debtId, 150));
  await expect(setNextDebtDue(scope, { ...next, amount: 851 })).rejects.toThrow(
    /exceeds/,
  );
  await expect(setNextDebtDue(scope, { ...next, on: day })).rejects.toThrow();
  await expect(
    setNextDebtDue(scope, { ...next, currency: "EUR" }),
  ).rejects.toThrow();
  await expect(setNextDebtDue(await tenant(), next)).rejects.toThrow();
  const results = await Promise.allSettled(
    [next, { ...next, amount: 60 }].map((due) => setNextDebtDue(scope, due)),
  );
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const amount = results[0].status === "fulfilled" ? 90 : 60;
  expect(await setNextDebtDue(scope, { ...next, amount })).toBe(debtId);
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 850, nextDue: { on: next.on, amount } },
  ]);
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(2);
});

it("accepts a future installment for an unknown balance without creating a payment", async () => {
  const scope = await tenant();
  session.id = scope.userId;
  try {
    const input = opening({ balance: null, nextDue: null });
    const debtId = await openDebt(scope, input);
    const next = { debtId, currency: "USD", on: "2027-02-05", amount: 100 };
    expect(
      await registerNextDebtDue({ ...next, on: "2027-02-30" }),
    ).toMatchObject({ ok: false });
    expect(await registerNextDebtDue(next)).toMatchObject({
      ok: true,
      data: { id: debtId },
    });
    expect(await openDebt(scope, input)).toBe(debtId);
    expect(await scope.selectFrom(ledger_transactions)).toHaveLength(0);
    const original = payment(debtId, 70);
    const saved = await recordDebtPayment(original);
    if (!saved.ok || !saved.data) throw new Error("Payment failed");
    const replacesEntryId = (await paymentEntry(scope, saved.data.id)).id;
    expect(
      await recordDebtPayment({ ...original, replacesEntryId, principal: 60 }),
    ).toMatchObject({ ok: true });
    expect(await listDebts()).toMatchObject({
      ok: true,
      data: [{ balance: null, nextDue: { on: next.on, amount: 40 } }],
    });
  } finally {
    session.id = "debt-owner";
  }
});

it("does not charge a corrected January overpayment again in February", async () => {
  const scope = await tenant();
  const debtId = await openDebt(scope, opening());
  const first = payment(debtId, 150);
  const transactionId = await payDebt(scope, first);
  const next = { debtId, on: "2027-02-05", amount: 90, currency: "USD" };
  await setNextDebtDue(scope, next);
  await payDebt(scope, {
    ...first,
    principal: 100,
    replacesEntryId: (await paymentEntry(scope, transactionId)).id,
  });
  await payDebt(scope, payment(debtId, 90));
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 810, nextDue: null },
  ]);
});

it("fills in a missing amount without losing prior payments or changing opening retries", async () => {
  const scope = await tenant();
  const input = opening({ nextDue: { on: due.on, amount: null } });
  const debtId = await openDebt(scope, input);
  await payDebt(scope, payment(debtId, 40));
  await setNextDebtDue(scope, { debtId, currency: "USD", ...due });
  expect(await openDebt(scope, input)).toBe(debtId);
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 960, nextDue: { ...due, amount: 60 } },
  ]);
});

it("keeps the linked installment when correcting a payment after removing a label", async () => {
  const scope = await tenant();
  await scope.insert(accounts, {
    source: "bank",
    label: "Bank",
    currency: "USD",
  });
  const id = await openDebt(scope, opening());
  const original = { ...payment(id), source: "bank" };
  const txId = await payDebt(scope, original);
  const edit = {
    ...original,
    principal: 35,
    replacesEntryId: (await paymentEntry(scope, txId)).id,
  };
  expect(await deleteAccountBySource(scope.userId, "bank")).toBe(true);
  await expect(payDebt(scope, { ...edit, source: "missing" })).rejects.toThrow(
    /account/,
  );
  await expect(
    payDebt(scope, { ...payment(id), source: "bank" }),
  ).rejects.toThrow(/account/);
  expect(await payDebt(scope, edit)).toBe(txId);
  const records = await getLedgerRecordsBetween(scope, day, day);
  const lines = records.find((r) => r.movement.id === txId)!.draft.lines;
  expect(
    lines.find((line) => line.account.kind === "liability")?.debtDueOn,
  ).toBe(due.on);
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 965, nextDue: { ...due, amount: 65 } },
  ]);
});

const bankDebit = {
  occurredOn: day,
  currency: "USD",
  amount: 40,
  kind: "expense" as const,
  description: "Computer store",
};

it("flags one matching payment for review only on its account and for its owner", async () => {
  const scope = await tenant();
  const source = "bank";
  await scope.insert(accounts, { source, label: "Bank", currency: "USD" });
  const id = await openDebt(scope, opening());
  const tx = await payDebt(scope, { ...payment(id), source });
  const row = { ...bankDebit, fingerprintKey: "debit", occurrence: 1 };
  const check = async (account: string, used: string[] = []) => {
    const result = await checkSheetRows({
      source: account,
      used,
      rows: [
        row,
        { ...row, occurrence: 2 },
        { ...row, description: "Lunch" },
        { ...row, amount: 40.01 },
        { ...row, kind: "income" },
        { ...row, currency: "EUR" },
        { ...row, occurredOn: "2026-12-26" },
      ],
    });
    if (!result.ok || !result.data) throw new Error("Sheet check failed");
    return result.data.checks;
  };
  session.id = scope.userId;
  try {
    const [match, ...others] = await check(source);
    expect(match).toMatchObject({
      state: "duplicate",
      match: { id: tx, source },
    });
    expect(isRowSelected(0, match, new Set())).toBe(false);
    expect(isRowSelected(0, match, new Set([0]))).toBe(true);
    expect(others.every((c) => c.state === "new")).toBe(true);
    expect((await check(source, [tx]))[0].state).toBe("new");
    expect((await check("other"))[0].state).toBe("new");
    const started = await startSheetImport({ source, fileName: "bank.csv" });
    if (!started.ok || !started.data) throw new Error("Import failed");
    const selected = {
      importId: started.data.importId,
      rows: [
        {
          sheet: "Sheet 1",
          row: 1,
          csv: { ...bankDebit, externalId: match.externalId },
        },
      ],
    };
    expect(await importSheetChunk(selected)).toMatchObject({
      ok: true,
      data: { imported: 1 },
    });
    expect(await importSheetChunk(selected)).toMatchObject({
      ok: true,
      data: { imported: 0 },
    });
    expect((await check(source))[0].state).toBe("already_imported");
    session.id = (await tenant()).userId;
    expect((await check(source))[0].state).toBe("new");
  } finally {
    session.id = "debt-owner";
  }
});

it("does not skip intervening Wise purchases or double-post a debt payment on reimport", async () => {
  const scope = await tenant();
  const source = "wise";
  await scope.insert(accounts, { source, label: "Wise", currency: "USD" });
  session.id = scope.userId;
  try {
    const before = "2026-12-20";
    await importCsvRows({
      source,
      rows: [{ ...bankDebit, occurredOn: before, externalId: "prior" }],
    });
    const id = await openDebt(scope, opening());
    await payDebt(scope, { ...payment(id), source });
    expect(await getLastImportDate(source)).toMatchObject({
      ok: true,
      data: { date: before },
    });
    const rows = [
      { ...bankDebit, occurredOn: "2026-12-24", externalId: "between" },
      { ...bankDebit, externalId: "repayment" },
      { ...bankDebit, externalId: "meal", description: "Lunch" },
    ];
    expect(await importCsvRows({ source, rows })).toMatchObject({
      ok: true,
      data: { imported: 2, skipped: 1 },
    });
    expect(await importCsvRows({ source, rows })).toMatchObject({
      ok: true,
      data: { imported: 0, skipped: 3 },
    });
    const records = await getLedgerRecordsBetween(scope, day, day);
    const movements = records.map((r) => r.movement);
    expect(periodTotals(movements, "all", "USD", {}).expense).toBe(40);
    expect(scopeBalance(movements, "all", "USD", {}, day, new Set())).toBe(-80);
    expect(await debtBalances(scope)).toMatchObject([{ balance: 960 }]);
  } finally {
    session.id = "debt-owner";
  }
});

it("keeps opening principal and payments distinct from cash, transfers and spending in history", async () => {
  const scope = await tenant();
  const input = opening();
  const id = await openDebt(scope, input);
  await payDebt(scope, payment(id));
  const history = (source: string) =>
    historyPage(scope.userId, day, "USD", { source, flow: "all" }, null);
  const { movements } = await history("all");
  const start = movements.find((m) => movementType(m) === "debt_opening")!;
  const paid = movements.find((m) => movementType(m) === "debt_payment")!;
  expect(rowFacts(start, "all")).toMatchObject({
    amount: 1000,
    source: input.creditor,
    isTransfer: false,
    debtType: "debt_opening",
  });
  expect(rowFacts(paid, "all")).toMatchObject({
    amount: 40,
    source: "manual",
    isTransfer: false,
    debtType: "debt_payment",
  });
  expect(transactionDetail(start, {})).toMatchObject({
    typeLabel: "Debt opening",
    primary: expect.stringMatching(/1,?000/),
  });
  expect(transactionDetail(paid, {})).toMatchObject({
    typeLabel: "Debt payment",
    direction: "out",
    primary: expect.stringContaining("40"),
  });
  expect(isBudgetShiftable(paid)).toBe(false);
  expect(timeEditLocked(paid)).toBe(true);
  expect((await history("manual")).matches).toEqual([paid.id]);
  const context = { baseCurrency: "USD", ratesByDate: {} };
  expect(
    filterTransactionSummaries(movements, context, { kind: "expense" }),
  ).toEqual([]);
  expect(filterTransactionSummaries(movements, context)).toContainEqual(
    expect.objectContaining({
      source: input.creditor,
      amount: 1000,
      kind: "debt_opening",
    }),
  );
});

it("claims a payment once when identical debits arrive in separate CSV files", async () => {
  const scope = await tenant();
  const source = "wise";
  await scope.insert(accounts, { source, label: "Wise", currency: "USD" });
  const id = await openDebt(scope, opening());
  const original = { ...payment(id), source };
  const paymentId = await payDebt(scope, original);
  const upload = (externalId: string) =>
    importCsvRows({ source, rows: [{ ...bankDebit, externalId }] });
  session.id = scope.userId;
  try {
    expect(await upload("one")).toMatchObject({
      ok: true,
      data: { imported: 0 },
    });
    expect(await upload("two")).toMatchObject({
      ok: true,
      data: { imported: 1 },
    });
    expect(await upload("one")).toMatchObject({
      ok: true,
      data: { imported: 0 },
    });
    expect(await upload("two")).toMatchObject({
      ok: true,
      data: { imported: 0 },
    });
    const movements = (await getLedgerRecordsBetween(scope, day, day)).map(
      (r) => r.movement,
    );
    expect(periodTotals(movements, "all", "USD", {}).expense).toBe(40);
    expect(scopeBalance(movements, "all", "USD", {}, day, new Set())).toBe(-80);
    expect(await debtBalances(scope)).toMatchObject([{ balance: 960 }]);
    await payDebt(scope, {
      ...original,
      principal: 35,
      replacesEntryId: (await paymentEntry(scope, paymentId)).id,
    });
    expect(await upload("one")).toMatchObject({
      ok: true,
      data: { imported: 0 },
    });
    expect(
      await importCsvRows({
        source,
        replace: true,
        rows: [{ ...bankDebit, externalId: "two" }],
      }),
    ).toMatchObject({ ok: true });
    expect(await debtBalances(scope)).toMatchObject([{ balance: 965 }]);
  } finally {
    session.id = "debt-owner";
  }
});

it("remembers the confirmed sheet match across separate imports", async () => {
  const scope = await tenant();
  const source = "bank";
  await scope.insert(accounts, { source, label: "Bank", currency: "USD" });
  await payDebt(scope, {
    ...payment(await openDebt(scope, opening())),
    source,
  });
  const review = async (fingerprintKey: string) => {
    const result = await checkSheetRows({
      source,
      used: [],
      rows: [{ ...bankDebit, fingerprintKey, occurrence: 1 }],
    });
    if (!result.ok || !result.data) throw new Error("Sheet check failed");
    return result.data.checks[0];
  };
  session.id = scope.userId;
  try {
    const first = await review("first");
    expect(first.state).toBe("duplicate");
    const started = await startSheetImport({ source, fileName: "first.csv" });
    if (!started.ok || !started.data) throw new Error("Import failed");
    expect(
      await finishSheetImport({
        importId: started.data.importId,
        rows: [skippedRowLog({ sheet: "A", row: 1 }, first)],
        layouts: [],
      }),
    ).toMatchObject({ ok: true });
    expect((await review("second")).state).toBe("new");
    expect((await review("first")).state).toBe("duplicate");
    expect(await undoSheetImportAction(started.data.importId)).toMatchObject({
      ok: true,
      data: { removed: 0 },
    });
    expect((await review("second")).state).toBe("duplicate");
    expect(await debtBalances(scope)).toMatchObject([{ balance: 960 }]);
  } finally {
    session.id = "debt-owner";
  }
});

async function setupLink(scope: UserScope, balance = 1000) {
  const debtId = await openDebt(scope, opening({ balance }));
  const reminderId = await insertReminder(scope, {
    label: "Computer store",
    amount: 100,
    currency: "USD",
    frequency: "MONTHLY",
    next_due_on: due.on,
  });
  return {
    debtId,
    reminderId,
    confirmed: true,
    currency: "USD",
    ...due,
  } as const;
}

it("rejects a completed reminder even when it is still active", async () => {
  const scope = await tenant();
  session.id = scope.userId;
  try {
    const debtId = await openDebt(scope, opening({ balance: 1000 }));
    const reminderId = await insertReminder(scope, {
      label: "Already paid",
      amount: 100,
      currency: "USD",
      frequency: "MONTHLY",
      next_due_on: due.on,
      active: true,
      installments_total: 1,
      installments_paid: 1,
    });
    const result = await linkDebtReminder({
      debtId,
      reminderId,
      confirmed: true,
      currency: "USD",
      ...due,
    });
    expect(result.ok).toBe(false);
    expect((await debtBalances(scope))[0].reminderId).toBeUndefined();
  } finally {
    session.id = "debt-owner";
  }
});

it("unlinks only the confirmed current pair and preserves partial payments", async () => {
  const scope = await tenant();
  const other = await tenant();
  session.id = scope.userId;
  try {
    const link = await setupLink(scope);
    const { debtId, reminderId, confirmed } = link;
    expect((await linkDebtReminder(link)).ok).toBe(true);
    const [before] = await debtBalances(scope);
    const request = {
      debtId,
      reminderId,
      confirmed,
      linkVersion: before.linkVersion!,
    };
    session.id = other.userId;
    expect((await unlinkDebtReminder(request)).ok).toBe(false);
    session.id = scope.userId;
    expect(
      (await unlinkDebtReminder({ ...request, debtId: crypto.randomUUID() }))
        .ok,
    ).toBe(false);
    expect(
      (
        await recordDebtPayment({
          ...payment(debtId),
          linkVersion: request.linkVersion,
        })
      ).ok,
    ).toBe(true);
    expect((await unlinkDebtReminder(request)).ok).toBe(false);
    const [partial] = await debtBalances(scope);
    expect(partial.installmentAmount).toBe(100);
    const bill = await getReminder(scope.userId, reminderId);
    const current = { ...request, linkVersion: partial.linkVersion! };
    expect((await unlinkDebtReminder(current)).ok).toBe(true);
    expect(await debtBalances(scope)).toEqual([
      {
        ...partial,
        reminderId: undefined,
        linkVersion: undefined,
        installmentAmount: undefined,
      },
    ]);
    expect(await getReminder(scope.userId, reminderId)).toEqual(bill);
    expect(
      (
        await recordDebtPayment({
          ...payment(debtId),
          linkVersion: current.linkVersion,
        })
      ).ok,
    ).toBe(false);
    expect((await linkDebtReminder({ ...link, amount: 60 })).ok).toBe(true);
    expect((await unlinkDebtReminder(current)).ok).toBe(false);
    expect((await debtBalances(scope))[0].reminderId).toBe(reminderId);
  } finally {
    session.id = "debt-owner";
  }
});

it("routes both views through one posting, including concurrent partial payments", async () => {
  const scope = await tenant();
  session.id = scope.userId;
  try {
    const link = await setupLink(scope);
    const { debtId, reminderId } = link;
    const read = () => getReminder(scope.userId, reminderId);
    expect((await linkDebtReminder(link)).ok).toBe(true);
    expect((await linkDebtReminder(link)).ok).toBe(true);
    const [debt] = await debtBalances(scope);
    const options = await getReminderPayOptions(reminderId, day);
    expect(options).toMatchObject({
      ok: true,
      data: {
        debtPayment: { debtId, linkVersion: debt.linkVersion },
        recent: [],
        suggested: [],
      },
    });
    expect((await markReminderPaid(reminderId, day)).ok).toBe(false);
    expect(
      (await markReminderPaid(reminderId, day, { skipExpense: true })).ok,
    ).toBe(false);
    expect((await recordDebtPayment(payment(debtId))).ok).toBe(false);
    const fromDebt = { ...payment(debtId), linkVersion: debt.linkVersion };
    if (!options.ok || !options.data?.debtPayment)
      throw new Error("Missing payment route");
    const route = options.data.debtPayment;
    const fromReminder = {
      ...payment(route.debtId),
      linkVersion: route.linkVersion,
    };
    const results = await Promise.all(
      [fromDebt, fromReminder].map((x) => recordDebtPayment(x)),
    );
    expect(results.filter((x) => x.ok)).toHaveLength(1);
    const winner = results[0].ok ? 0 : 1;
    expect(await recordDebtPayment([fromDebt, fromReminder][winner])).toEqual(
      results[winner],
    );
    expect(await read()).toMatchObject({
      amount: 60,
      next_due_on: due.on,
      installments_paid: 0,
    });
    const [partial] = await debtBalances(scope);
    expect(partial).toMatchObject({
      balance: 960,
      nextDue: { ...due, amount: 60 },
    });
    const rest = { ...payment(debtId, 60), linkVersion: partial.linkVersion };
    expect((await recordDebtPayment({ ...rest, source: "absent" })).ok).toBe(
      false,
    );
    expect(await read()).toMatchObject({ amount: 60, installments_paid: 0 });
    expect((await recordDebtPayment({ ...rest, principal: 9999 })).ok).toBe(
      false,
    );
    const settled = await recordDebtPayment(rest);
    expect(settled.ok).toBe(true);
    expect(await recordDebtPayment(rest)).toEqual(settled);
    expect(await read()).toMatchObject({
      amount: 100,
      next_due_on: "2027-02-05",
      installments_paid: 1,
    });
    expect(await debtBalances(scope)).toMatchObject([
      { balance: 900, nextDue: { on: "2027-02-05", amount: 100 } },
    ]);
    expect(await scope.selectFrom(ledger_transactions)).toHaveLength(3);
  } finally {
    session.id = "debt-owner";
  }
});

it("requires owner confirmation and keeps equal installments independent", async () => {
  const scope = await tenant();
  const a = await setupLink(scope, 100);
  const b = await setupLink(scope);
  expect((await linkDebtReminder(a)).ok).toBe(false);
  session.id = scope.userId;
  try {
    expect(
      debtReminderSchema.safeParse({ ...a, confirmed: false }).success,
    ).toBe(false);
    expect((await linkDebtReminder({ ...a, amount: 99 })).ok).toBe(false);
    expect((await linkDebtReminder(a)).ok).toBe(true);
    expect(
      (await linkDebtReminder({ ...b, reminderId: a.reminderId })).ok,
    ).toBe(false);
    expect(
      (await linkDebtReminder({ ...a, reminderId: b.reminderId })).ok,
    ).toBe(false);
    const debt = (await debtBalances(scope)).find(
      (row) => row.id === a.debtId,
    )!;
    const input = { ...payment(a.debtId, 100), linkVersion: debt.linkVersion };
    expect((await recordDebtPayment(input)).ok).toBe(true);
    expect((await recordDebtPayment(input)).ok).toBe(true);
    expect(await getReminder(scope.userId, a.reminderId)).toMatchObject({
      active: false,
      installments_paid: 1,
    });
    expect((await markReminderPaid(a.reminderId, day)).ok).toBe(false);
    expect(await getReminder(scope.userId, b.reminderId)).toMatchObject({
      amount: 100,
      installments_paid: 0,
    });
    expect((await markReminderPaid(b.reminderId, day)).ok).toBe(true);
  } finally {
    session.id = "debt-owner";
  }
});

it("caps the final installment and rejects stale requests after stopping a reminder", async () => {
  const scope = await tenant();
  session.id = scope.userId;
  try {
    const link = await setupLink(scope, 150);
    await linkDebtReminder(link);
    const [first] = await debtBalances(scope);
    await payDebt(scope, {
      ...payment(link.debtId, 100),
      linkVersion: first.linkVersion,
    });
    const [second] = await debtBalances(scope);
    expect(second.nextDue?.amount).toBe(50);
    expect(await getReminder(scope.userId, link.reminderId)).toMatchObject({
      amount: 50,
    });
    expect((await stopReminder(link.reminderId)).ok).toBe(true);
    expect(
      (
        await recordDebtPayment({
          ...payment(link.debtId, 50),
          linkVersion: second.linkVersion,
        })
      ).ok,
    ).toBe(false);
    expect((await recordDebtPayment(payment(link.debtId, 50))).ok).toBe(true);
  } finally {
    session.id = "debt-owner";
  }
});

it("protects a final installment and preserves its full amount after split payments", async () => {
  const scope = await tenant();
  session.id = scope.userId;
  try {
    const link = await setupLink(scope, 150);
    await scope.update(recurring_payments, { installments_total: 2 });
    expect((await linkDebtReminder(link)).ok).toBe(true);
    const pay = async (principal: number) => {
      const [debt] = await debtBalances(scope);
      await payDebt(scope, {
        ...payment(debt.id, principal),
        linkVersion: debt.linkVersion,
      });
    };
    await pay(100);
    for (const skipExpense of [false, true]) {
      expect(
        (await markReminderPaid(link.reminderId, day, { skipExpense })).ok,
      ).toBe(false);
    }
    expect(await scope.selectFrom(ledger_transactions)).toHaveLength(2);
    await pay(20);
    await pay(30);
    expect(await getReminder(scope.userId, link.reminderId)).toMatchObject({
      amount: 50,
      active: false,
      installments_paid: 2,
    });
    expect((await debtBalances(scope))[0].balance).toBe(0);
  } finally {
    session.id = "debt-owner";
  }
});

it("edits an old expense note without modifying a linked reminder or posting a stale calendar expense", async () => {
  const scope = await tenant();
  session.id = scope.userId;
  try {
    const debtId = await openDebt(scope, opening());
    const occurredOn = "2026-12-05";
    const expense = {
      kind: "expense",
      amount: 100,
      currency: "USD",
      note: "Store",
      occurredOn,
    } as const;
    const txn = await createTransaction({
      ...expense,
      submissionId: crypto.randomUUID(),
      repeat: { frequency: "MONTHLY", label: "Store" },
    });
    if (!txn.ok || !txn.data) throw new Error("Could not create expense");
    const [row] = await scope.selectFrom(recurring_payments);
    expect(
      (
        await linkDebtReminder({
          debtId,
          reminderId: row.id,
          confirmed: true,
          currency: "USD",
          ...due,
        })
      ).ok,
    ).toBe(true);
    expect(
      (
        await updateTransaction({
          id: txn.data.id,
          occurredOn,
          note: "December",
        })
      ).ok,
    ).toBe(true);
    expect(
      (await getLedgerRecordsBetween(scope, occurredOn, occurredOn))[0].draft
        .note,
    ).toBe("December");
    expect(
      (
        await createTransaction({
          ...expense,
          reminderPayment: row,
          submissionId: crypto.randomUUID(),
        })
      ).ok,
    ).toBe(false);
    expect(
      (await markReminderPaid(row.id, day, { linkTransactionId: txn.data.id }))
        .ok,
    ).toBe(false);
    expect(await scope.selectFrom(ledger_transactions)).toHaveLength(2);
    expect(await getReminder(scope.userId, row.id)).toEqual(row);
    expect((await debtBalances(scope))[0].reminderId).toBe(row.id);
  } finally {
    session.id = "debt-owner";
  }
});

it("posts a normal calendar expense and advances once, even with a stale second submission", async () => {
  const scope = await tenant();
  session.id = scope.userId;
  try {
    const link = await setupLink(scope);
    const [row] = await scope.selectFrom(recurring_payments);
    const input = {
      kind: "expense",
      amount: 100,
      currency: "USD",
      occurredOn: day,
      note: "Edited",
      reminderPayment: row,
    } as const;
    const results = await Promise.all([
      createTransaction({ ...input, submissionId: crypto.randomUUID() }),
      createTransaction({ ...input, submissionId: crypto.randomUUID() }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await getReminder(scope.userId, link.reminderId)).toMatchObject({
      installments_paid: 1,
    });
    expect(
      await scope.selectFrom(
        ledger_transactions,
        eq(ledger_transactions.recurring_id, row.id),
      ),
    ).toMatchObject([{ note: "Edited", comment: row.label }]);
  } finally {
    session.id = "debt-owner";
  }
});

it("keeps the 31st for a linked debt after a partial payment and a short month", async () => {
  const scope = await tenant();
  session.id = scope.userId;
  try {
    const nextDue = { on: "2026-01-31", amount: 100 };
    const debtId = await openDebt(
      scope,
      opening({ nextDue, openedOn: "2025-12-20" }),
    );
    const reminderId = await insertReminder(scope, {
      label: "Computer store",
      currency: "USD",
      frequency: "MONTHLY",
      amount: 100,
      next_due_on: nextDue.on,
    });
    expect(
      (
        await linkDebtReminder({
          debtId,
          reminderId,
          currency: "USD",
          confirmed: true,
          ...nextDue,
        })
      ).ok,
    ).toBe(true);
    for (const [principal, occurredOn, on, amount] of [
      [40, "2026-01-20", "2026-01-31", 60],
      [60, "2026-02-03", "2026-02-28", 100],
      [100, "2026-02-26", "2026-03-31", 100],
    ] as const) {
      const [debt] = await debtBalances(scope);
      const result = await recordDebtPayment({
        ...payment(debtId, principal),
        occurredOn,
        linkVersion: debt.linkVersion,
      });
      expect(result).toMatchObject({ ok: true });
      expect(await getReminder(scope.userId, reminderId)).toMatchObject({
        next_due_on: on,
        amount,
      });
      expect((await debtBalances(scope))[0].nextDue).toMatchObject({
        on,
        amount,
      });
    }
  } finally {
    session.id = "debt-owner";
  }
});

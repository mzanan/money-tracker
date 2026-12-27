import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import {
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
import { deleteAccountBySource } from "@/lib/data/accounts";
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
import type { OpenDebt } from "@/lib/schemas/debt";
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
    data: [{ id, balance: 960, nextDue: { ...due, amount: 60 } }],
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
    { id: unknown, balance: null, nextDue: { ...due, amount: 60 } },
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
  const update = { ...original, replacesEntryId: entry.id, principal: 40 };
  expect(await payDebt(scope, update)).toBe(transactionId);
  expect(await payDebt(scope, update)).toBe(transactionId);
  expect(await debtBalances(scope)).toMatchObject([
    { balance: 960, nextDue: { ...due, amount: 60 } },
  ]);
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

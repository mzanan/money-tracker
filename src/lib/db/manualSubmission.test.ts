import { setAccountCurrencies } from "@/lib/actions/accounts";
import { recordTransfer } from "@/lib/actions/transfers";
import {
  recordCashExchange,
  recordCashWithdrawal,
  recordWithdrawalExpense,
} from "@/lib/actions/cash";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeEach, expect, it, vi } from "vitest";

import { trackActivation } from "@/lib/activation";
import { createTransaction } from "@/lib/actions/transactions";
import {
  deleteLedgerTransactions,
  postLedgerTransaction,
} from "@/lib/data/ledgerWrites";
import { flowLines } from "@/lib/ledger/builders";
import { emptyDraft } from "@/lib/ledger/posting";
import { scaleResolver } from "@/lib/ledger/scale";
import { saveManualSubmission } from "@/lib/data/manualSubmission";
import { pool } from "@/lib/db";
import {
  ledger_entries,
  ledger_transactions,
  manual_submissions,
  recurring_payments,
  user,
} from "./schema";
import { forUser } from "./scope";

const session = vi.hoisted(() => ({ id: "" }));
vi.mock("@/lib/session", () => ({ getUser: async () => ({ id: session.id }) }));
vi.mock("@/lib/activation", () => ({ trackActivation: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const owner = new Pool({ connectionString: process.env.DATABASE_URL_OWNER });
const expense = {
  kind: "expense",
  amount: 12,
  currency: "USD",
  source: "manual",
  occurredOn: "2026-12-29",
  note: "Lunch",
  fee: 0.5,
} as const;

async function tenant() {
  const id = crypto.randomUUID();
  await drizzle(owner)
    .insert(user)
    .values({
      id,
      email: id + "@test.invalid",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  session.id = id;
  return forUser(id);
}

beforeEach(async () => {
  vi.clearAllMocks();
  await tenant();
});
afterAll(async () => {
  await owner.end();
  await pool().end();
});

it("replays a committed expense including its fee and reminder exactly once", async () => {
  const scope = forUser(session.id);
  const submissionId = crypto.randomUUID();
  const input = {
    ...expense,
    submissionId,
    repeat: { label: "Lunch", frequency: "MONTHLY" as const },
  };
  const [a, b] = await Promise.all([
    createTransaction(input),
    createTransaction({ ...input, submissionId: submissionId.toUpperCase() }),
  ]);
  expect(a.ok).toBe(true);
  expect(b).toEqual(a);
  expect(await createTransaction(input)).toEqual(a);
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(1);
  expect(await scope.selectFrom(ledger_entries)).toHaveLength(4);
  expect(await scope.selectFrom(recurring_payments)).toHaveLength(1);
  expect(await scope.selectFrom(manual_submissions)).toHaveLength(1);
  expect(trackActivation).toHaveBeenCalledTimes(1);
  expect(await createTransaction({ ...input, amount: 15 })).toMatchObject({
    ok: false,
    error: expect.stringContaining("different details"),
  });
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(1);
});

it("keeps identical purchases separate and scopes the same submission ID to each user", async () => {
  const input = { ...expense, submissionId: crypto.randomUUID() };
  const a = await createTransaction(input);
  const b = await createTransaction({
    ...input,
    submissionId: crypto.randomUUID(),
  });
  expect(a.ok && b.ok && a.data?.id !== b.data?.id).toBe(true);
  expect(
    await forUser(session.id).selectFrom(ledger_transactions),
  ).toHaveLength(2);
  const other = await tenant();
  expect(await other.selectFrom(manual_submissions)).toHaveLength(0);
  const c = await createTransaction(input);
  expect(c.ok && a.ok && a.data?.id !== c.data?.id).toBe(true);
  expect(await other.selectFrom(manual_submissions)).toHaveLength(1);
});

it("cannot resurrect an expense after deletion", async () => {
  const scope = forUser(session.id);
  const input = { ...expense, submissionId: crypto.randomUUID() };
  const result = await createTransaction(input);
  if (!result.ok || !result.data) throw Error("Expected a saved transaction");
  await deleteLedgerTransactions(scope, [result.data.id]);
  expect(await createTransaction(input)).toMatchObject({
    ok: false,
    error: expect.stringContaining("already removed"),
  });
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(0);
});

it("rolls back the receipt with the transaction, leaving a valid retry", async () => {
  const scope = forUser(session.id);
  const input = { ...expense, submissionId: crypto.randomUUID() };
  await expect(
    scope.transaction(async (tx) => {
      await saveManualSubmission(tx, input, (scope) =>
        postLedgerTransaction(scope, {
          ...emptyDraft(expense.occurredOn),
          lines: flowLines({
            ...expense,
            money: expense,
            scaleOf: scaleResolver([]),
          }),
        }),
      );
      expect(await tx.selectFrom(ledger_transactions)).toHaveLength(1);
      expect(await tx.selectFrom(manual_submissions)).toHaveLength(1);
      throw Error("abort");
    }),
  ).rejects.toThrow("abort");
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(0);
  expect(await scope.selectFrom(ledger_entries)).toHaveLength(0);
  expect(await scope.selectFrom(manual_submissions)).toHaveLength(0);
  expect((await createTransaction(input)).ok).toBe(true);
  expect(
    (await createTransaction({ ...input, submissionId: "broken" })).ok,
  ).toBe(false);
});

it("keeps transfers, withdrawals, withdrawal expenses and exchanges single on a lost response", async () => {
  const scope = forUser(session.id);
  const { occurredOn, currency } = expense;
  const bank = { source: "bank", currency, occurredOn, amount: 37 };
  const request = {
    ...bank,
    destinationSource: "manual",
    submissionId: crypto.randomUUID(),
    fees: [{ amount: 1, payer: "origin" as const }],
  };
  const withdrawal = {
    ...bank,
    chargedCurrency: currency,
    submissionId: crypto.randomUUID(),
    fee: 1,
    total: 38,
  };
  const converted = {
    cashAmount: 37,
    cashCurrency: currency,
    source: bank.source,
    occurredOn,
    chargedCurrency: currency,
    total: 38,
    fee: 1,
    submissionId: crypto.randomUUID(),
  };
  const exchange = {
    outCurrency: currency,
    outAmount: 10,
    inCurrency: "VND",
    inAmount: 250000,
    occurredOn,
    submissionId: crypto.randomUUID(),
  };
  for (const save of [
    () => recordTransfer(request),
    () => recordCashWithdrawal(withdrawal),
    () => recordWithdrawalExpense(converted),
    () => recordCashExchange(exchange),
  ]) {
    const [first, retry] = await Promise.all([save(), save()]);
    expect(first).toEqual({ ok: true });
    expect(retry).toEqual(first);
  }
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(4);
  expect(await scope.selectFrom(manual_submissions)).toHaveLength(4);
  expect(await recordTransfer({ ...request, amount: 38 })).toMatchObject({
    ok: false,
  });
  expect(
    await recordTransfer({ ...request, submissionId: crypto.randomUUID() }),
  ).toEqual({ ok: true });
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(5);
});

it("rejects a manual creation without a submission ID before it can debit twice", async () => {
  for (const save of [
    createTransaction,
    recordCashExchange,
    recordWithdrawalExpense,
    recordCashWithdrawal,
    recordTransfer,
  ]) {
    const result = await Reflect.apply(save, undefined, [expense]);
    expect(result).toMatchObject({
      ok: false,
      error: expect.stringContaining("Reload"),
    });
  }
  expect(
    await forUser(session.id).selectFrom(ledger_transactions),
  ).toHaveLength(0);
});

it("cannot reuse a saved draft to change the account or switch to a transfer", async () => {
  const scope = forUser(session.id);
  const input = {
    ...expense,
    source: "bank",
    submissionId: crypto.randomUUID(),
  };
  const result = await createTransaction(input);
  expect(result.ok).toBe(true);
  const conflict = {
    ok: false,
    error: expect.stringContaining("different details"),
  };
  expect(await createTransaction({ ...input, source: "manual" })).toMatchObject(
    conflict,
  );
  expect(
    await recordTransfer({ ...input, destinationSource: "manual" }),
  ).toMatchObject(conflict);
  expect(await createTransaction(input)).toEqual(result);
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(1);
  expect(await scope.selectFrom(manual_submissions)).toHaveLength(1);
});

it("replays a payment before checking the advanced reminder and rejects a separate stale payment", async () => {
  const scope = forUser(session.id);
  const start = await createTransaction({
    ...expense,
    submissionId: crypto.randomUUID(),
    repeat: { label: "Lunch", frequency: "MONTHLY" },
  });
  expect(start.ok).toBe(true);
  const [reminderPayment] = await scope.selectFrom(recurring_payments);
  const input = {
    ...expense,
    occurredOn: "2027-01-29",
    reminderPayment,
    submissionId: crypto.randomUUID(),
  };
  const [saved, retry] = await Promise.all([
    createTransaction(input),
    createTransaction(input),
  ]);
  expect(saved.ok).toBe(true);
  expect(retry).toEqual(saved);
  expect(await createTransaction(input)).toEqual(saved);
  expect(
    await createTransaction({ ...input, submissionId: crypto.randomUUID() }),
  ).toMatchObject({ ok: false });
  expect(await scope.selectFrom(recurring_payments)).toMatchObject([
    { installments_paid: 2, last_paid_on: input.occurredOn },
  ]);
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(2);
  expect(await scope.selectFrom(manual_submissions)).toHaveLength(2);
});

it("accepts a corrected retry after rejection and records one income", async () => {
  const scope = forUser(session.id);
  const input = {
    ...expense,
    kind: "income" as const,
    submissionId: crypto.randomUUID(),
  };
  expect((await createTransaction({ ...input, fee: 20 })).ok).toBe(false);
  expect(await scope.selectFrom(manual_submissions)).toHaveLength(0);
  const results = await Promise.all(
    Array.from({ length: 6 }, () => createTransaction(input)),
  );
  expect(results[0].ok).toBe(true);
  for (const result of results) expect(result).toEqual(results[0]);
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(1);
  expect(await scope.selectFrom(manual_submissions)).toHaveLength(1);
});

it("confirms saved transfers and withdrawals after account currency restrictions change", async () => {
  const scope = forUser(session.id);
  const { occurredOn, currency } = expense;
  const bank = { source: "bank", currency, amount: 12, occurredOn };
  const saves = [
    (submissionId: string) =>
      recordTransfer({ ...bank, destinationSource: "manual", submissionId }),
    (submissionId: string) =>
      recordCashWithdrawal({
        ...bank,
        chargedCurrency: currency,
        total: 12,
        submissionId,
      }),
    (submissionId: string) =>
      recordWithdrawalExpense({
        source: "bank",
        cashAmount: 12,
        cashCurrency: currency,
        chargedCurrency: currency,
        occurredOn,
        total: 12,
        submissionId,
      }),
  ];
  const ids = saves.map(() => crypto.randomUUID());
  expect(await setAccountCurrencies("bank", ["USD"])).toEqual({ ok: true });
  for (const [i, save] of saves.entries())
    expect(await save(ids[i])).toEqual({ ok: true });
  expect(await setAccountCurrencies("bank", ["EUR"])).toEqual({ ok: true });
  for (const [i, save] of saves.entries()) {
    expect.soft(await save(ids[i])).toEqual({ ok: true });
    expect(await save(crypto.randomUUID())).toMatchObject({
      ok: false,
      error: expect.stringContaining("EUR"),
    });
  }
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(3);
  expect(await scope.selectFrom(manual_submissions)).toHaveLength(3);
});

it("checks the current destination currency only when posting a new credit", async () => {
  const input = {
    submissionId: crypto.randomUUID(),
    source: "bank",
    destinationSource: "wise",
    amount: 15,
    currency: "USD",
    occurredOn: expense.occurredOn,
  };
  expect(await recordTransfer(input)).toEqual({ ok: true });
  expect(await setAccountCurrencies("wise", ["EUR"])).toEqual({ ok: true });
  expect(await recordTransfer(input)).toEqual({ ok: true });
  expect(
    await recordTransfer({ ...input, submissionId: crypto.randomUUID() }),
  ).toMatchObject({
    ok: false,
    error: expect.stringContaining("EUR"),
  });
  expect(
    await recordTransfer({
      ...input,
      receivedOn: null,
      submissionId: crypto.randomUUID(),
    }),
  ).toEqual({ ok: true });
  expect(
    await forUser(session.id).selectFrom(ledger_transactions),
  ).toHaveLength(2);
});

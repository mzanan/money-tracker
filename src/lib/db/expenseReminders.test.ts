import { eq } from "drizzle-orm";
import {
  recordCashWithdrawal,
  recordWithdrawalExpense,
} from "@/lib/actions/cash";
import { storageScale } from "@/lib/constants/currencies";
import {
  createReminder,
  markReminderPaid,
  getReminderPayOptions,
  stopReminder,
} from "@/lib/actions/reminders";
import {
  getLedgerRecord,
  postLedgerTransaction,
} from "@/lib/data/ledgerWrites";
import { transferPosting, flowLines, feeLines } from "@/lib/ledger/builders";
import { emptyDraft } from "@/lib/ledger/posting";
import { canStartReminder } from "@/lib/ledger/candidates";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import { pool } from "@/lib/db";
import { forUser } from "@/lib/db/scope";
import { ledger_transactions, recurring_payments, user } from "@/lib/db/schema";
import { getReminder, getActiveReminders } from "@/lib/data/reminders";
import { createTransaction } from "@/lib/actions/transactions";

const session = vi.hoisted(() => ({ id: "" }));
vi.mock("@/lib/activation", () => ({ trackActivation: vi.fn() }));
vi.mock("@/lib/session", () => ({ getUser: async () => session }));
vi.mock("@/lib/preferences.server", () => ({
  userToday: async () => "2026-12-29",
}));
vi.mock("@/lib/rates", () => ({ getRates: async () => ({ rates: null }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const owner = new Pool({ connectionString: process.env.DATABASE_URL_OWNER });
beforeEach(async () => {
  const id = crypto.randomUUID();
  session.id = id;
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

const bill = {
  label: "Rent",
  frequency: "MONTHLY",
  nextDueOn: "2026-12-30",
  amount: 98,
  currency: "USD",
} as const;
const expense = {
  submissionId: crypto.randomUUID(),
  kind: "expense",
  amount: 98,
  currency: "USD",
  occurredOn: "2026-12-29",
} as const;

function bankTransfer(
  recurringId: string | null = null,
  receivedOn: string | null = expense.occurredOn,
) {
  return postLedgerTransaction(forUser(session.id), {
    ...emptyDraft(expense.occurredOn),
    recurringId,
    lines: transferPosting({
      origin: "bank",
      destination: "manual",
      sent: expense,
      received: expense,
      originFee: 2,
      destinationFee: 0,
      sentOn: expense.occurredOn,
      receivedOn,
      scaleOf: storageScale,
    }),
  });
}

it("rejects income and both settled and pending transfers without advancing the bill", async () => {
  const scope = forUser(session.id);
  const income = await postLedgerTransaction(scope, {
    ...emptyDraft(expense.occurredOn),
    lines: flowLines({
      kind: "income",
      source: "bank",
      money: expense,
      occurredOn: expense.occurredOn,
      scaleOf: storageScale,
    }),
  });
  const row = await createReminder(bill);
  if (!row.ok || !row.data) throw new Error("Missing bill");
  const { id } = row.data;
  for (const linkTransactionId of [
    income,
    await bankTransfer(),
    await bankTransfer(null, null),
  ]) {
    const record = await getLedgerRecord(scope, linkTransactionId);
    expect(record && canStartReminder(record.movement)).toBe(false);
    expect(await createReminder({ ...bill, linkTransactionId })).toMatchObject({
      ok: false,
      error: expect.stringContaining("expenses"),
    });
    expect(
      (await markReminderPaid(id, expense.occurredOn, { linkTransactionId }))
        .ok,
    ).toBe(false);
  }
  expect(await scope.selectFrom(recurring_payments)).toMatchObject([
    { id, installments_paid: 0, next_due_on: bill.nextDueOn },
  ]);
});

it("blocks old transfer reminders in Calendar and both payment actions without touching history", async () => {
  const scope = forUser(session.id);
  const result = await createReminder(bill);
  if (!result.ok || !result.data) throw new Error("Missing bill");
  const { id } = result.data;
  const txId = await bankTransfer(id);
  const row = await getReminder(session.id, id);
  if (!row) throw new Error("Missing reminder");
  expect(await getReminderPayOptions(id, expense.occurredOn)).toMatchObject({
    ok: false,
    error: expect.stringContaining("can’t pay a bill"),
  });
  expect((await markReminderPaid(id, expense.occurredOn)).ok).toBe(false);
  expect(
    await createTransaction({ ...expense, reminderPayment: row }),
  ).toMatchObject({
    ok: false,
    error: expect.stringContaining("can’t pay a bill"),
  });
  expect(await getReminder(session.id, id)).toEqual(row);
  expect(await scope.selectFrom(ledger_transactions)).toMatchObject([
    { id: txId, recurring_id: id },
  ]);
  expect((await stopReminder(id)).ok).toBe(true);
});

it("links a real purchase with fees once, leaving unrelated reminders payable", async () => {
  const scope = forUser(session.id);
  const id = await postLedgerTransaction(scope, {
    ...emptyDraft(expense.occurredOn),
    lines: [
      ...flowLines({
        kind: "expense",
        source: "bank",
        money: expense,
        occurredOn: expense.occurredOn,
        scaleOf: storageScale,
      }),
      ...feeLines(
        "bank",
        { currency: "USD", amount: 2 },
        expense.occurredOn,
        storageScale,
      ),
    ],
  });
  const row = await getLedgerRecord(scope, id);
  expect(row && canStartReminder(row.movement)).toBe(true);
  const linked = await createReminder({ ...bill, linkTransactionId: id });
  if (!linked.ok || !linked.data) throw new Error("Link failed");
  expect(
    (
      await markReminderPaid(linked.data.id, expense.occurredOn, {
        linkTransactionId: id,
      })
    ).ok,
  ).toBe(false);
  expect((await markReminderPaid(linked.data.id, bill.nextDueOn)).ok).toBe(
    true,
  );
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(2);
});

it("excludes both kinds of ATM withdrawal from the menu, suggestions and manual links", async () => {
  const args = {
    source: "bank",
    chargedCurrency: "USD",
    total: 100,
    fee: 2,
    occurredOn: expense.occurredOn,
  };
  expect(
    await recordCashWithdrawal({
      ...args,
      currency: "USD",
      amount: 98,
      submissionId: crypto.randomUUID(),
    }),
  ).toEqual({ ok: true });
  expect(
    await recordWithdrawalExpense({
      ...args,
      cashAmount: 98,
      cashCurrency: "USD",
      submissionId: crypto.randomUUID(),
    }),
  ).toEqual({ ok: true });
  const scope = forUser(session.id);
  const row = await createReminder(bill);
  if (!row.ok || !row.data) throw new Error("Missing bill");
  const id = row.data.id;
  const rows = await scope.selectFrom(ledger_transactions);
  expect(rows).toHaveLength(2);
  expect(await getReminderPayOptions(id, expense.occurredOn)).toMatchObject({
    ok: true,
    data: { recent: [], suggested: [] },
  });
  for (const { id: linkTransactionId } of rows) {
    const record = await getLedgerRecord(scope, linkTransactionId);
    expect(record && canStartReminder(record.movement)).toBe(false);
    expect((await createReminder({ ...bill, linkTransactionId })).ok).toBe(
      false,
    );
    expect(
      (await markReminderPaid(id, expense.occurredOn, { linkTransactionId }))
        .ok,
    ).toBe(false);
  }
  expect(await scope.selectFrom(recurring_payments)).toMatchObject([
    { installments_paid: 0 },
  ]);
  const atm = await Promise.all(
    rows.map((row) => getLedgerRecord(scope, row.id)),
  );
  const single = atm.find(
    (row) => row && row.movement.externalRefs.length === 1,
  );
  if (!single) throw new Error("No single-sided withdrawal");
  await scope.update(
    ledger_transactions,
    { recurring_id: id },
    eq(ledger_transactions.id, single.movement.id),
  );
  expect(
    (await markReminderPaid(id, expense.occurredOn, { skipExpense: true })).ok,
  ).toBe(false);
  expect(await scope.selectFrom(recurring_payments)).toMatchObject([
    { installments_paid: 0 },
  ]);
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(2);
});

it("does not reuse a payment after its original reminder link is cleared", async () => {
  const scope = forUser(session.id);
  const result = await createReminder(bill);
  if (!result.ok || !result.data) throw new Error("Missing bill");
  expect((await markReminderPaid(result.data.id, bill.nextDueOn)).ok).toBe(
    true,
  );
  const [tx] = await scope.selectFrom(ledger_transactions);
  await scope.update(
    ledger_transactions,
    { recurring_id: null },
    eq(ledger_transactions.id, tx.id),
  );
  expect((await createReminder({ ...bill, linkTransactionId: tx.id })).ok).toBe(
    false,
  );
  expect(
    (
      await markReminderPaid(result.data.id, bill.nextDueOn, {
        linkTransactionId: tx.id,
      })
    ).ok,
  ).toBe(false);
  expect(await scope.selectFrom(recurring_payments)).toMatchObject([
    { installments_paid: 1 },
  ]);
});

it("allows exactly one reminder for concurrent links to an expense", async () => {
  const scope = forUser(session.id);
  const result = await createTransaction(expense);
  if (!result.ok || !result.data) throw new Error("Missing expense");
  const input = { ...bill, linkTransactionId: result.data.id };
  const saves = await Promise.all([
    createReminder(input),
    createReminder(input),
  ]);
  expect(saves.filter((r) => r.ok)).toHaveLength(1);
  const [row] = await scope.selectFrom(recurring_payments);
  expect(await scope.selectFrom(ledger_transactions)).toMatchObject([
    { recurring_id: row.id },
  ]);
});

it("does not charge the last installment twice when the purchase already paid it", async () => {
  const scope = forUser(session.id);
  const tx = await createTransaction(expense);
  if (!tx.ok || !tx.data) throw new Error("Missing purchase");
  const billResult = await createReminder({
    ...bill,
    linkTransactionId: tx.data.id,
    installmentsTotal: 1,
    lastPaidOn: expense.occurredOn,
  });
  if (!billResult.ok || !billResult.data) throw new Error("Missing bill");
  const id = billResult.data.id;
  expect((await markReminderPaid(id, bill.nextDueOn)).ok).toBe(false);
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(1);
  expect(await getReminder(session.id, id)).toMatchObject({
    active: false,
    installments_paid: 1,
  });
  await scope.update(
    recurring_payments,
    { active: true },
    eq(recurring_payments.id, id),
  );
  expect(await getActiveReminders(session.id)).toEqual([]);
  expect((await getReminderPayOptions(id, bill.nextDueOn)).ok).toBe(false);
  expect(
    (await markReminderPaid(id, bill.nextDueOn, { skipExpense: true })).ok,
  ).toBe(false);
  expect(await scope.selectFrom(ledger_transactions)).toHaveLength(1);
});

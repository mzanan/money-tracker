import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import {
  createReminder,
  markReminderPaid,
  getReminderPayOptions,
  undoReminderPayment,
  stopReminder,
  updateReminder,
} from "@/lib/actions/reminders";
import {
  createTransaction,
  deleteTransaction,
  updateTransaction,
} from "@/lib/actions/transactions";
import { getReminder } from "@/lib/data/reminders";
import { recordWithdrawalExpense } from "@/lib/actions/cash";
import { importCsvRows } from "@/lib/actions/csvImport";
import { getLedgerData } from "@/lib/data/ledgerMovements";
import { dashboardPayments } from "@/lib/ledger/dashboardPayments";
import { excludePaidReminders } from "@/lib/fixedExpenses";
import { paymentDifference } from "@/lib/paymentReview";
import { syncedDraft } from "@/lib/integrations/syncedDraft";
import { storageScale } from "@/lib/constants/currencies";
import * as ledgerWrites from "@/lib/data/ledgerWrites";
import { ActionError } from "@/lib/actionError";
import { monthlyLedger } from "@/lib/data/monthlyLedger";
import { pool } from "@/lib/db";
import { forUser } from "./scope";
import { ledger_transactions, user } from "./schema";

const session = vi.hoisted(() => ({ id: "" }));
vi.mock("@/lib/session", () => ({ getUser: async () => session }));
vi.mock("@/lib/activation", () => ({ trackActivation: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/preferences.server", () => ({
  userToday: async () => "2026-12-30",
}));
vi.mock("@/lib/rates", () => ({ getRates: async () => ({ rates: null }) }));
const owner = new Pool({ connectionString: process.env.DATABASE_URL_OWNER });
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
}
beforeAll(async () => {
  await owner.query(
    "insert into crypto_assets(code,name,scale) values ('USDT','Tether',6) on conflict do nothing",
  );
});
beforeEach(tenant);
afterAll(async () => {
  await owner.end();
  await pool().end();
});
const day = "2026-12-30";
const bill = {
  label: "Phone",
  amount: 20,
  currency: "USD",
  nextDueOn: day,
  frequency: "MONTHLY",
  installmentsTotal: 2,
} as const;
const scope = () => forUser(session.id);
const current = async (id: string) => (await getReminder(session.id, id))!;
const tx = async (id: string) =>
  (await ledgerWrites.getLedgerRecord(scope(), id))!.draft;
async function purchase(amount = 2, occurredOn = day) {
  const res = await createTransaction({
    submissionId: crypto.randomUUID(),
    amount,
    occurredOn,
    kind: "expense",
    currency: "USD",
    source: "manual",
    note: "Coffee",
    fee: 0.25,
  });
  if (!res.ok || !res.data) throw Error("Missing expense");
  return res.data.id;
}
async function setup(amount = 2, occurredOn = day, currency = "USD") {
  const id = await createReminder({ ...bill, currency });
  if (!id.ok || !id.data) throw Error("Missing reminder");
  const linkTransactionId = await purchase(amount, occurredOn);
  const before = await current(id.data.id);
  const choices = await getReminderPayOptions(before.id, day);
  if (!choices.ok || !choices.data) throw Error("Missing options");
  const candidate = [...choices.data.recent, ...choices.data.suggested].find(
    (c) => c.id === linkTransactionId,
  )!;
  return { id: before.id, linkTransactionId, expected: before, candidate };
}
const revision = async (id: string) =>
  (await monthlyLedger(session.id, day, "2026-12")).movements.find(
    (m) => m.id === id,
  )?.paymentRevisionId;
it.each([
  [2, day],
  [20, "2026-12-29"],
] as const)(
  "requires review for %s USD on %s and leaves the expense untouched",
  async (amount, date) => {
    const opt = await setup(amount, date);
    expect((await markReminderPaid(opt.id, day, opt)).ok).toBe(false);
    expect(await current(opt.id)).toEqual(opt.expected);
    expect((await tx(opt.linkTransactionId)).recurringId).toBeNull();
  },
);
it("reverses an incorrect match without deleting the coffee, fees or the next installment", async () => {
  const opt = await setup();
  const { id, linkTransactionId: key } = opt;
  const original = await tx(key);
  expect(
    (await markReminderPaid(id, day, { ...opt, confirmed: true })).ok,
  ).toBe(true);
  const token = await revision(key);
  expect(token).toBeTruthy();
  expect((await deleteTransaction(key)).ok).toBe(false);
  expect((await undoReminderPayment(key, token!)).ok).toBe(true);
  expect(await tx(key)).toEqual(original);
  expect(await current(id)).toMatchObject({
    installments_paid: 0,
    active: true,
    last_paid_on: null,
    next_due_on: day,
  });
  expect(await revision(key)).toBeFalsy();
  const actual = await purchase(20);
  expect(
    (
      await markReminderPaid(id, day, {
        linkTransactionId: actual,
        expected: await current(id),
      })
    ).ok,
  ).toBe(true);
  expect((await undoReminderPayment(key, token!)).ok).toBe(false);
  expect(await current(id)).toMatchObject({
    installments_paid: 1,
    active: true,
    next_due_on: "2027-01-30",
  });
  expect(await scope().selectFrom(ledger_transactions)).toHaveLength(2);
});
it("uses the actual expense date after review and refuses a stale choice", async () => {
  const opt = await setup(20, "2026-12-29");
  const key = opt.linkTransactionId;
  const confirmed = { ...opt, confirmed: true };
  expect(
    (
      await updateTransaction({
        id: key,
        occurredOn: opt.candidate.occurredOn,
        note: "Dinner",
        tags: ["cafe"],
      })
    ).ok,
  ).toBe(true);
  expect((await markReminderPaid(opt.id, day, confirmed)).ok).toBe(false);
  expect(await current(opt.id)).toEqual(opt.expected);
  const updated = {
    ...confirmed,
    candidate: { ...opt.candidate, note: "Dinner" },
  };
  const original = await tx(key);
  expect((await markReminderPaid(opt.id, day, updated)).ok).toBe(true);
  expect((await current(opt.id)).last_paid_on).toBe("2026-12-29");
  expect((await undoReminderPayment(key, (await revision(key))!)).ok).toBe(
    true,
  );
  expect(await tx(key)).toEqual(original);
});
it("accepts one simultaneous link and reversal, never reusing a stale receipt", async () => {
  const opt = await setup(20);
  const { id, linkTransactionId: key } = opt;
  const link = () => markReminderPaid(id, day, opt);
  expect(
    (await Promise.all([link(), link()])).filter((r) => r.ok),
  ).toHaveLength(1);
  const token = (await revision(key))!;
  const undo = () => undoReminderPayment(key, token);
  expect(
    (await Promise.all([undo(), undo()])).filter((r) => r.ok),
  ).toHaveLength(1);
  expect(
    (await markReminderPaid(id, day, { ...opt, expected: await current(id) }))
      .ok,
  ).toBe(true);
  expect(await revision(key)).not.toEqual(token);
  expect((await undo()).ok).toBe(false);
  expect((await current(id)).installments_paid).toBe(1);
});
it("undoes a final payment before an older one and keeps the new expense on retry", async () => {
  const opt = await setup(20);
  const { id, linkTransactionId: key } = opt;
  expect((await markReminderPaid(id, day, opt)).ok).toBe(true);
  const first = (await revision(key))!;
  const prior = await current(id);
  const input = {
    submissionId: crypto.randomUUID(),
    occurredOn: "2026-12-31",
    kind: "expense",
    currency: "USD",
    amount: 20,
    reminderPayment: prior,
    note: "Phone",
    source: "manual",
  } as const;
  const res = await createTransaction(input);
  if (!res.ok || !res.data) throw Error("Missing second payment");
  const second = res.data.id;
  expect((await undoReminderPayment(key, first)).ok).toBe(false);
  expect(await current(id)).toMatchObject({
    active: false,
    installments_paid: 2,
  });
  expect(
    (await undoReminderPayment(second, (await revision(second))!)).ok,
  ).toBe(true);
  expect(await current(id)).toMatchObject({
    active: true,
    installments_paid: 1,
    next_due_on: prior.next_due_on,
    last_paid_on: prior.last_paid_on,
  });
  expect((await tx(second)).recurringId).toBeNull();
  await createTransaction(input);
  expect((await current(id)).installments_paid).toBe(1);
  expect((await undoReminderPayment(key, first)).ok).toBe(true);
  expect(await current(id)).toMatchObject({
    active: true,
    installments_paid: 0,
    next_due_on: day,
    last_paid_on: null,
  });
  expect(await scope().selectFrom(ledger_transactions)).toHaveLength(2);
});
it("protects linked amounts, dates and ownership and never reopens a stopped bill", async () => {
  const opt = await setup(20);
  const { id, linkTransactionId: key } = opt;
  expect((await markReminderPaid(id, day, opt)).ok).toBe(true);
  const token = (await revision(key))!;
  const original = await tx(key);
  const first = session.id;
  await tenant();
  expect((await undoReminderPayment(key, token)).ok).toBe(false);
  session.id = first;
  expect(
    (await updateTransaction({ id: key, occurredOn: "2026-12-29" })).ok,
  ).toBe(false);
  for (const kind of ["income", "expense"] as const) {
    expect(
      (
        await updateTransaction({
          id: key,
          occurredOn: day,
          flow: { kind, currency: "USD", amount: 19 },
        })
      ).ok,
    ).toBe(false);
  }
  expect((await stopReminder(id)).ok).toBe(true);
  expect((await undoReminderPayment(key, token)).ok).toBe(false);
  expect(await tx(key)).toEqual(original);
  expect((await current(id)).active).toBe(false);
});
it("returns a generated expense to the list of available payments", async () => {
  const { id } = await setup();
  expect((await markReminderPaid(id, day)).ok).toBe(true);
  const paid = (await scope().selectFrom(ledger_transactions)).find(
    (r) => r.recurring_id === id,
  )!;
  expect(
    (await undoReminderPayment(paid.id, (await revision(paid.id))!)).ok,
  ).toBe(true);
  const choices = await getReminderPayOptions(id, day);
  if (!choices.ok || !choices.data) throw Error("Missing options");
  expect(
    [...choices.data.recent, ...choices.data.suggested].map((c) => c.id),
  ).toContain(paid.id);
});

it("reviews a different currency even if the numeric amounts match", async () => {
  const opt = await setup(20, day, "VND");
  expect((await markReminderPaid(opt.id, day, opt)).ok).toBe(false);
  expect(
    (
      await markReminderPaid(opt.id, day, {
        ...opt,
        confirmed: true,
        candidate: { ...opt.candidate, currency: "VND" },
      })
    ).ok,
  ).toBe(false);
  expect(await current(opt.id)).toEqual(opt.expected);
  expect(
    (await markReminderPaid(opt.id, day, { ...opt, confirmed: true })).ok,
  ).toBe(true);
  expect((await current(opt.id)).currency).toBe("VND");
});
it("keeps a changed due date and allows undo after manually restoring the original dates", async () => {
  const opt = await setup(20);
  const { id, linkTransactionId: key } = opt;
  expect((await markReminderPaid(id, day, opt)).ok).toBe(true);
  const token = (await revision(key))!;
  const change = async (nextDueOn: string) => {
    const input = {
      ...bill,
      id,
      nextDueOn,
      expectedUpdatedAt: (await current(id)).updated_at,
    };
    expect((await updateReminder(input)).ok).toBe(true);
  };
  await change("2027-01-27");
  expect((await undoReminderPayment(key, token)).ok).toBe(false);
  expect((await current(id)).next_due_on).toBe("2027-01-27");
  await change(day);
  expect((await undoReminderPayment(key, token)).ok).toBe(true);
  expect(await current(id)).toMatchObject({
    installments_paid: 0,
    active: true,
    last_paid_on: null,
    next_due_on: day,
  });
});

async function newBill(
  overrides: Partial<Parameters<typeof createReminder>[0]> = {},
) {
  const result = await createReminder({ ...bill, ...overrides });
  if (!result.ok || !result.data) throw Error("Missing reminder");
  return result.data.id;
}

async function checkPending(id: string) {
  const reminder = await current(id);
  const { movements, ratesByDate } = await getLedgerData(session.id, day);
  expect(
    dashboardPayments([reminder], movements, "USD", ratesByDate, day, 200)
      .pending,
  ).toHaveLength(1);
  expect(excludePaidReminders([reminder], movements)).toHaveLength(1);
}

it("respects an explicit undo over the inferred match for the same bill", async () => {
  const id = await newBill();
  expect((await markReminderPaid(id, day)).ok).toBe(true);
  const [paid] = await scope().selectFrom(ledger_transactions);
  const undo = async () => {
    expect(
      (await undoReminderPayment(paid.id, (await revision(paid.id))!)).ok,
    ).toBe(true);
    await checkPending(id);
  };
  await undo();
  const sameLabel = await newBill();
  const ledger = await monthlyLedger(session.id, day, "2026-12");
  expect(
    excludePaidReminders(
      [await current(id), await current(sameLabel)],
      ledger.movements,
    ).map((r) => r.id),
  ).toEqual([id]);
  expect(
    (
      await markReminderPaid(id, day, {
        linkTransactionId: paid.id,
        expected: await current(id),
      })
    ).ok,
  ).toBe(true);
  await undo();
  expect(await scope().selectFrom(ledger_transactions)).toHaveLength(1);
});

it("does not infer payment from an ATM withdrawal with a matching label", async () => {
  const id = await newBill({ label: "Rent" });
  expect(
    await recordWithdrawalExpense({
      source: "bank",
      chargedCurrency: "USD",
      cashAmount: 20,
      cashCurrency: "USD",
      total: 20,
      fee: 0,
      occurredOn: day,
      submissionId: crypto.randomUUID(),
      note: "Rent",
    }),
  ).toEqual({ ok: true });
  await checkPending(id);
});

it("names every changed field when amounts are hidden", async () => {
  const r = await current(await newBill());
  const candidate = {
    source: "bank",
    id: "x",
    note: null,
    currency: "EUR",
    amount: 200,
    occurredOn: day,
  };
  expect(paymentDifference(r, day, candidate)).toBe(
    "The amount and currency differ.",
  );
  expect(paymentDifference(r, "2026-12-29", candidate)).toBe(
    "The amount, currency and payment date differ.",
  );
});

const csvRow = (externalId: string, amount = 20) => ({
  kind: "expense" as const,
  amount,
  currency: "USD",
  occurredOn: day,
  description: "Phone",
  externalId,
  feeAmount: 0.5,
});
async function linkedCsv(original = "A") {
  expect(
    (await importCsvRows({ source: "wise", rows: [csvRow(original)] })).ok,
  ).toBe(true);
  const [row] = await scope().selectFrom(ledger_transactions);
  const id = await newBill();
  expect(
    (
      await markReminderPaid(id, day, {
        linkTransactionId: row.id,
        expected: await current(id),
      })
    ).ok,
  ).toBe(true);
  return { id, key: row.id, token: (await revision(row.id))! };
}
it("reconciles an exact CSV replacement including fees and keeps undo through retries", async () => {
  const { id, key, token } = await linkedCsv();
  const rows = [csvRow("B"), csvRow("C", 4)];
  for (let attempt = 0; attempt < 2; attempt++) {
    expect(
      (await importCsvRows({ source: "wise", rows, replace: true })).ok,
    ).toBe(true);
    expect(await scope().selectFrom(ledger_transactions)).toHaveLength(2);
    expect((await tx(key)).recurringId).toBe(id);
    expect(
      (await tx(key)).externalRefs.map((r) => r.externalId).sort(),
    ).toEqual(["csv:b", "csv:b:fee"]);
    expect(await revision(key)).toBe(token);
  }
  expect((await undoReminderPayment(key, token)).ok).toBe(true);
  expect(
    (
      await importCsvRows({
        source: "wise",
        rows: [csvRow("D")],
        replace: true,
      })
    ).ok,
  ).toBe(true);
  await checkPending(id);
  expect(await scope().selectFrom(ledger_transactions)).toHaveLength(1);
});
it("rejects conflicting, ambiguous or invalid replacements without changing a linked expense", async () => {
  const { key, token } = await linkedCsv();
  const before = await tx(key);
  for (const rows of [
    [csvRow("B", 21)],
    [csvRow("B"), csvRow("C")],
    [csvRow("B"), csvRow("C", 0)],
    [{ ...csvRow("B"), feeAmount: 1 }],
  ]) {
    expect(
      (await importCsvRows({ source: "wise", rows, replace: true })).ok,
    ).toBe(false);
    expect(await scope().selectFrom(ledger_transactions)).toHaveLength(1);
    expect(await tx(key)).toEqual(before);
    expect(await revision(key)).toBe(token);
  }
});

it.each([
  ["new id and fee", "A", { ...csvRow("B"), feeAmount: 1 }],
  ["new id and description", "A", { ...csvRow("B"), description: "PHONE" }],
  [
    "a changed description without an ID",
    "",
    { ...csvRow(""), description: "PHONE" },
  ],
] as const)(
  "retains an explicit undo on CSV replacement with %s",
  async (_, original, row) => {
    const { key, id, token } = await linkedCsv(original);
    expect((await undoReminderPayment(key, token)).ok).toBe(true);
    const before = await tx(key);
    expect(
      (await importCsvRows({ source: "wise", rows: [row], replace: true })).ok,
    ).toBe(false);
    expect(await tx(key)).toEqual(before);
    await checkPending(id);
  },
);

it("rejects recycled CSV identifiers on a payment instead of duplicating the bill", async () => {
  const { key, token } = await linkedCsv();
  const before = await tx(key);
  const bus = { ...csvRow("A", 4), description: "Bus" };
  for (const rows of [
    [bus, csvRow("B")],
    [csvRow("B"), { ...bus, externalId: "B" }],
    [csvRow("A", 21)],
  ]) {
    expect(
      (await importCsvRows({ source: "wise", rows, replace: true })).ok,
    ).toBe(false);
    expect(await scope().selectFrom(ledger_transactions)).toHaveLength(1);
    expect(await tx(key)).toEqual(before);
    expect(await revision(key)).toBe(token);
  }
});

it("keeps the original reminder link and gives an actionable message when there is no undo", async () => {
  expect(
    (await importCsvRows({ source: "wise", rows: [csvRow("A")] })).ok,
  ).toBe(true);
  const [row] = await scope().selectFrom(ledger_transactions);
  const id = await newBill({ linkTransactionId: row.id });
  const result = await importCsvRows({
    source: "wise",
    rows: [csvRow("B", 4)],
    replace: true,
  });
  expect(result).toMatchObject({
    ok: false,
    error: expect.stringMatching(/include.*original/i),
  });
  expect((await tx(row.id)).recurringId).toBe(id);
});

const debit = (amount: number, on = day) =>
  syncedDraft(
    {
      externalId: "bybit:" + amount,
      kind: "expense",
      amount,
      currency: "USDT",
      occurredAt: on + "T12:00:00.000Z",
      tags: [],
      note: "card",
    },
    "bybit",
    on,
    storageScale,
  )!;

it.each([true, false])(
  "picks the exact Bybit debit before a close one regardless of order (%s)",
  async (exactFirst) => {
    const id = await newBill({ currency: "USDT" });
    expect((await markReminderPaid(id, day)).ok).toBe(true);
    const [row] = await scope().selectFrom(ledger_transactions);
    const drafts = [debit(20), debit(21, "2026-12-31")];
    await ledgerWrites.postSynced(
      session.id,
      "bybit",
      exactFirst ? drafts : drafts.reverse(),
    );
    expect((await tx(row.id)).externalRefs).toContainEqual({
      origin: "bybit",
      externalId: "bybit:20",
    });
    expect(await scope().selectFrom(ledger_transactions)).toHaveLength(2);
  },
);

it("rejects a same-day retry after Bybit reconciles a generated expense", async () => {
  const id = await newBill({ currency: "USDT" });
  expect((await markReminderPaid(id, day)).ok).toBe(true);
  await ledgerWrites.postSynced(session.id, "bybit", [debit(20)]);
  expect((await markReminderPaid(id, day)).ok).toBe(false);
  expect((await current(id)).installments_paid).toBe(1);
  expect(await scope().selectFrom(ledger_transactions)).toHaveLength(1);
});

it("absorbs a manual payment into a Bybit sync without losing its undo, even on retry", async () => {
  const id = await newBill({ currency: "USDT" });
  expect(await markReminderPaid(id, day)).toMatchObject({
    ok: true,
    data: { expenseAdded: true },
  });
  const [payment] = await scope().selectFrom(ledger_transactions);
  const token = (await revision(payment.id))!;
  const drafts = [debit(20), debit(4)];
  const sync = () => ledgerWrites.postSynced(session.id, "bybit", drafts);
  expect(await sync()).toEqual({ imported: 2, absorbed: 1 });
  expect(await sync()).toEqual({ imported: 0, absorbed: 0 });
  expect(await scope().selectFrom(ledger_transactions)).toHaveLength(2);
  expect(await tx(payment.id)).toMatchObject({
    recurringId: id,
    externalRefs: expect.arrayContaining([
      { origin: "bybit", externalId: "bybit:20" },
      { origin: "manual", externalId: "reminder:" + id + ":" + day },
    ]),
  });
  expect(await revision(payment.id)).toBe(token);
  expect((await undoReminderPayment(payment.id, token)).ok).toBe(true);
  expect(await tx(payment.id)).toMatchObject({
    recurringId: null,
    externalRefs: [{ origin: "bybit", externalId: "bybit:20" }],
  });
  expect(await sync()).toEqual({ imported: 0, absorbed: 0 });
});

it("rolls back the prior batch and replacement references on a late CSV failure", async () => {
  const { key, token } = await linkedCsv();
  const before = await tx(key);
  const batch = Array.from({ length: 499 }, (_, i) => csvRow("extra-" + i, 3));
  const originalPost = ledgerWrites.postLedgerTransactions;
  const post = vi.spyOn(ledgerWrites, "postLedgerTransactions");
  post
    .mockImplementationOnce(originalPost)
    .mockRejectedValueOnce(new ActionError("Second batch failed"));
  try {
    const rows = [csvRow("B"), ...batch, csvRow("late", 4)];
    expect(
      await importCsvRows({ source: "wise", rows, replace: true }),
    ).toMatchObject({ ok: false, error: "Second batch failed" });
    expect(post).toHaveBeenCalledTimes(2);
    expect(await scope().selectFrom(ledger_transactions)).toHaveLength(1);
    expect(await tx(key)).toEqual(before);
    expect(await revision(key)).toBe(token);
  } finally {
    post.mockRestore();
  }
  expect(
    (
      await importCsvRows({
        source: "wise",
        rows: [csvRow("B")],
        replace: true,
      })
    ).ok,
  ).toBe(true);
});

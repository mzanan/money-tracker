import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import {
  createReminder,
  getReminderPayOptions,
  markReminderPaid,
  undoReminderPayment,
  updateReminder,
} from "@/lib/actions/reminders";
import { createTransaction } from "@/lib/actions/transactions";
import { getReminder } from "@/lib/data/reminders";
import { buildIcsFeed } from "@/lib/ical";
import { pool } from "@/lib/db";
import { ledger_transactions, recurring_payments, user } from "./schema";
import { forUser } from "./scope";
import type { CreateReminderInput } from "@/lib/schemas/reminder";

const session = vi.hoisted(() => ({ id: "" }));
vi.mock("@/lib/session", () => ({ getUser: async () => session }));
vi.mock("@/lib/activation", () => ({ trackActivation: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const owner = new Pool({ connectionString: process.env.DATABASE_URL_OWNER });
beforeEach(async () => {
  const id = crypto.randomUUID();
  session.id = id;
  await drizzle(owner)
    .insert(user)
    .values({
      id,
      email: id + "@test.invalid",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
});
afterAll(async () => {
  await owner.end();
  await pool().end();
});

const rent = {
  label: "Rent",
  frequency: "MONTHLY",
  amount: 425,
  currency: "USD",
  nextDueOn: "2027-01-31",
} as const;
const expense = (occurredOn: string) => ({
  kind: "expense" as const,
  amount: 425,
  currency: "USD",
  occurredOn,
  submissionId: crypto.randomUUID(),
});
async function bill(input: CreateReminderInput = rent) {
  const res = await createReminder(input);
  if (!res.ok || !res.data) throw new Error("Failed to create a reminder");
  return res.data.id;
}
async function read(id: string) {
  const row = await getReminder(session.id, id);
  if (!row) throw new Error("Reminder missing");
  return row;
}
async function pay(id: string, day: string, next: string) {
  const res = await markReminderPaid(id, day, { skipExpense: true });
  expect(res.ok).toBe(true);
  expect(await read(id)).toMatchObject({
    last_paid_on: day,
    next_due_on: next,
  });
}

it.each([
  ["2026-12-30", "2026-12-29", "2027-01-30"],
  ["2026-12-30", "2026-12-31", "2027-01-30"],
  ["2026-12-30", "2027-02-08", "2027-01-30"],
])(
  "keeps %s on schedule for an actual expense on %s",
  async (nextDueOn, occurredOn, next) => {
    const id = await bill({ ...rent, nextDueOn });
    const result = await createTransaction({
      ...expense(occurredOn),
      reminderPayment: await read(id),
    });
    expect(result.ok).toBe(true);
    expect(await read(id)).toMatchObject({
      next_due_on: next,
      last_paid_on: occurredOn,
      installments_paid: 1,
    });
    expect(
      await forUser(session.id).selectFrom(ledger_transactions),
    ).toMatchObject([{ occurred_on: occurredOn, recurring_id: id }]);
  },
);

it.each([
  ["2027", "28"],
  ["2028", "29"],
])(
  "restores the 31st after February in %s, even after a label edit",
  async (year, last) => {
    const id = await bill({ ...rent, nextDueOn: year + "-01-31" });
    const feb = year + "-02-" + last;
    await pay(id, year + "-01-25", feb);
    expect(
      await updateReminder({
        ...rent,
        id,
        expectedUpdatedAt: (await read(id)).updated_at,
        label: "Office rent",
        lastPaidOn: year + "-01-25",
        nextDueOn: feb,
      }),
    ).toEqual({ ok: true });
    expect(buildIcsFeed([await read(id)])).toContain("BYMONTHDAY=-1");
    await pay(id, year + "-03-03", year + "-03-31");
  },
);

it("keeps an automatic 31st and accepts a deliberate change to the 12th", async () => {
  const scope = forUser(session.id);
  const res = await createTransaction({
    ...expense("2027-01-31"),
    repeat: { frequency: "MONTHLY", label: "Rent" },
  });
  expect(res.ok).toBe(true);
  const [row] = await scope.selectFrom(recurring_payments);
  expect(row.next_due_on).toBe("2027-02-28");
  await pay(row.id, "2027-02-26", "2027-03-31");
  expect(
    (
      await updateReminder({
        ...rent,
        id: row.id,
        nextDueOn: "2027-04-12",
        expectedUpdatedAt: (await read(row.id)).updated_at,
      })
    ).ok,
  ).toBe(true);
  await pay(row.id, "2027-04-24", "2027-05-12");
});

it("uses the actual transaction day on link and does not skip another installment after a stale confirmation", async () => {
  const id = await bill();
  const row = await read(id);
  const tx = await createTransaction(expense("2027-02-03"));
  if (!tx.ok || !tx.data) throw new Error("Missing expense");
  const options = await getReminderPayOptions(id, "2027-02-03");
  if (!options.ok || !options.data) throw new Error("Missing options");
  const candidate = [...options.data.suggested, ...options.data.recent].find(
    (item) => item.id === tx.data?.id,
  );
  expect(candidate).toBeDefined();
  expect(
    (
      await markReminderPaid(id, "2027-01-20", {
        linkTransactionId: tx.data.id,
        candidate,
        confirmed: true,
        expected: row,
      })
    ).ok,
  ).toBe(true);
  expect(
    (
      await markReminderPaid(id, "2027-01-20", {
        skipExpense: true,
        expected: row,
      })
    ).ok,
  ).toBe(false);
  expect(await read(id)).toMatchObject({
    next_due_on: "2027-02-28",
    last_paid_on: "2027-02-03",
    installments_paid: 1,
  });
});

it("uses only the recorded day for an old reminder with no agreed day", async () => {
  const [row] = await forUser(session.id)
    .insert(recurring_payments, {
      label: "Old",
      frequency: "MONTHLY",
      next_due_on: "2027-02-28",
      last_paid_on: "2027-01-31",
    })
    .returning();
  expect(row.scheduled_day).toBeNull();
  await pay(row.id, "2027-03-01", "2027-03-28");
});

it("keeps the weekday, custom cadence and leap anniversary", async () => {
  const weekly = await bill({
    ...rent,
    frequency: "WEEKLY",
    nextDueOn: "2026-12-30",
  });
  await pay(weekly, "2026-12-28", "2027-01-06");
  const custom = await bill({
    ...rent,
    frequency: "CUSTOM_MONTHS",
    intervalMonths: 2,
    nextDueOn: "2026-12-30",
  });
  await pay(custom, "2026-12-31", "2027-02-28");
  await pay(custom, "2027-03-04", "2027-04-30");
  const annual = await bill({
    ...rent,
    frequency: "YEARLY",
    nextDueOn: "2028-02-29",
  });
  for (let y = 2029; y <= 2032; y++)
    await pay(
      annual,
      y - 1 + "-03-02",
      y + "-02-" + (y === 2032 ? "29" : "28"),
    );
});

it("does not let an older form move an already paid bill back to its previous due date", async () => {
  const id = await bill();
  const before = await read(id);
  await pay(id, "2027-01-30", "2027-02-28");
  expect(
    (
      await updateReminder({
        ...rent,
        id,
        label: "New title",
        expectedUpdatedAt: before.updated_at,
      })
    ).ok,
  ).toBe(false);
  expect(await read(id)).toMatchObject({
    next_due_on: "2027-02-28",
    last_paid_on: "2027-01-30",
    installments_paid: 1,
  });
});

it("keeps a calculated January 31 date distinct from a deliberate February 28 date", async () => {
  for (const fromLastPaid of [true, false]) {
    const id = await bill({
      ...rent,
      nextDueOn: "2027-02-28",
      lastPaidOn: "2027-01-31",
      fromLastPaid,
    });
    await pay(id, "2027-03-03", fromLastPaid ? "2027-03-31" : "2027-03-28");
  }
  expect(
    (
      await createReminder({
        ...rent,
        nextDueOn: "2027-02-26",
        lastPaidOn: "2027-01-31",
        fromLastPaid: true,
      })
    ).ok,
  ).toBe(false);
});

it.each([
  ["2027-01-31", "2027-02-28", "2027-03-31"],
  ["2028-01-31", "2028-02-29", "2028-03-31"],
  ["2027-03-31", "2027-04-30", "2027-05-31"],
  ["2027-01-30", "2027-02-28", "2027-03-30"],
])(
  "keeps the agreed day when restoring the previous shorter month from %s",
  async (first, short, next) => {
    const id = await bill({ ...rent, nextDueOn: first });
    const early = first.slice(0, 8) + "25";
    await pay(id, early, short);
    await pay(id, short.slice(0, 8) + "27", next);
    expect(
      await updateReminder({
        ...rent,
        id,
        lastPaidOn: early,
        nextDueOn: short,
        expectedUpdatedAt: (await read(id)).updated_at,
      }),
    ).toEqual({ ok: true });
    expect((await read(id)).scheduled_day).toBe(Number(first.slice(-2)));
    await pay(id, short, next);
  },
);

it("does not infer the old day on a deliberate change to another short month", async () => {
  const id = await bill();
  await pay(id, "2027-01-20", "2027-02-28");
  expect(
    await updateReminder({
      ...rent,
      id,
      nextDueOn: "2027-04-30",
      expectedUpdatedAt: (await read(id)).updated_at,
    }),
  ).toEqual({ ok: true });
  await pay(id, "2027-04-29", "2027-05-30");
});

it.each([true, false])(
  "restores the agreed date after editing and undoing a payment (legacy %s)",
  async (legacy) => {
    const id = await bill({ ...rent, installmentsTotal: 6 });
    if (!legacy) await pay(id, "2027-01-29", "2027-02-28");
    const paymentDate = legacy ? "2027-01-31" : "2027-02-25";
    const before = await read(id);
    expect(
      (await markReminderPaid(id, paymentDate, { expected: before })).ok,
    ).toBe(true);
    const {
      rows: [revision],
    } = await owner.query(
      "select id,transaction_id from ledger_revisions where user_id=$1 and snapshot->'payment'->>'reminderId'=$2",
      [session.id, id],
    );
    if (legacy)
      await owner.query(
        "update ledger_revisions set snapshot = snapshot #- '{payment,before,scheduled_day}' #- '{payment,after,scheduled_day}' where id=$1",
        [revision.id],
      );
    for (const nextDueOn of ["2027-03-12", "2027-02-28"]) {
      const current = await read(id);
      expect(
        (
          await updateReminder({
            ...rent,
            id,
            installmentsTotal: 6,
            nextDueOn,
            lastPaidOn: paymentDate,
            expectedUpdatedAt: current.updated_at,
          })
        ).ok,
      ).toBe(true);
    }
    expect(
      (await undoReminderPayment(revision.transaction_id, revision.id)).ok,
    ).toBe(true);
    expect(await read(id)).toMatchObject({
      next_due_on: before.next_due_on,
      installments_paid: before.installments_paid,
    });
    if (legacy) await pay(id, "2027-01-30", "2027-02-28");
    await pay(id, "2027-02-26", "2027-03-31");
    expect((await read(id)).installments_paid).toBe(2);
  },
);

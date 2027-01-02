import { excludePaidReminders } from "@/lib/fixedExpenses";
import { emergencyFund } from "./emergencyFund";
import { describe, expect, it } from "vitest";

import { ALL_SOURCES } from "@/lib/constants/sources";
import type { RecurringPayment } from "@/types/db";
import type { Movement, MovementLine } from "@/types/ledger";

import { LEDGER_KEYS } from "./accounts";
import {
  dashboardBalance,
  dashboardLabel,
  dashboardMonth,
  trendWindow,
} from "./dashboard";
import { expenseName } from "./expenseBreakdown";
import { monthMovements } from "./scope";
import { spendingChange } from "./spendingChange";

const today = "2026-12-26";
const rent = {
  id: "rent",
  label: "Rent",
  amount: 425,
  currency: "USD",
  next_due_on: "2026-12-31",
  active: true,
  frequency: "MONTHLY",
  installments_paid: 0,
  installments_total: null,
  last_paid_on: null,
} as RecurringPayment;

function entry(
  kind: "equity" | "expense" | "income",
  amount: number,
  source = "bank",
  currency = "USD",
  date = today,
): Movement {
  const line = {
    id: "line",
    accountId: source + currency,
    kind: "asset",
    key: source,
    currency,
    amount: kind === "expense" ? -amount : amount,
    role: "amount",
    occurredOn: date,
    legacyTxId: null,
  } satisfies MovementLine;
  return {
    id: kind,
    occurredOn: date,
    occurredAt: date,
    budgetMonth: null,
    note: null,
    comment: null,
    tags: [],
    isFixed: null,
    recurringId: null,
    transitDestination: null,
    externalRefs: [],
    leg: null,
    lines: [
      line,
      {
        ...line,
        kind,
        key:
          kind === "equity" ? LEDGER_KEYS.opening : LEDGER_KEYS.uncategorized,
        amount: -line.amount,
      },
    ],
  };
}

const balance = (rows: Movement[], reminders = [rent]) =>
  dashboardBalance(rows, reminders, "USD", {}, today, new Set(["deposit"]));
const month = (rows: Movement[]) =>
  dashboardMonth(monthMovements(rows, ALL_SOURCES, "2026-12"), "USD", {});

describe("Dashboard", () => {
  it("keeps available funds and pending bills separate from this month's deficit", () => {
    const rows = [
      entry("equity", 620, "bank", "USD", "2026-11-30"),
      entry("equity", 500, "deposit"),
      entry("income", 1200),
      entry("expense", 1000),
      entry("expense", 440),
      entry("income", 100, "bank", "USD", "2027-01-01"),
    ];
    expect(balance(rows)).toMatchObject({
      total: 380,
      payments: { total: 425, left: -45, pending: [rent] },
    });
    const { totals, breakdown } = month(rows);
    expect(totals).toEqual({ income: 1200, expense: 1440, net: -240 });
    expect(breakdown?.groups).toMatchObject([{ label: null, amount: 1440 }]);
  });
  it("distinguishes empty history, an unknown starting balance and a spent balance", () => {
    const lunch = entry("expense", 8.5);
    expect(month([]).totals).toBeNull();
    expect(balance([]).total).toBeNull();
    expect(balance([lunch])).toMatchObject({
      total: null,
      payments: { left: null },
      known: false,
    });
    expect(month([lunch])).toMatchObject({
      totals: { expense: 8.5 },
      breakdown: { groups: [{ amount: 8.5 }], proportional: false },
    });
    expect(balance([entry("equity", 100), lunch]).total).toBe(91.5);
    expect(balance([entry("equity", 8.5), lunch]).total).toBe(0);
  });
  it("respects month overrides and ignores opening funds and internal transfers", () => {
    const opening = entry("equity", 100);
    const expense = { ...entry("expense", 8.5), budgetMonth: "2027-01" };
    const transfer = {
      ...expense,
      budgetMonth: null,
      lines: [expense.lines[0], entry("income", 8.5, "manual").lines[0]],
    };
    expect(month([opening, transfer, expense]).totals).toBeNull();
    expect(balance([opening, expense]).total).toBe(91.5);
  });
  it("keeps native amounts when rates are missing and skips the comparison", () => {
    const rows = [
      entry("equity", 100),
      entry("income", 50),
      entry("expense", 10),
      entry("equity", 200000, "manual", "VND"),
      entry("expense", 50000, "manual", "VND"),
    ];
    expect(balance(rows)).toMatchObject({
      total: null,
      payments: { left: null },
    });
    expect(month(rows)).toEqual({
      totals: null,
      spentPercent: null,
      breakdown: null,
      native: [
        { currency: "USD", income: 50, expense: 10 },
        { currency: "VND", income: 0, expense: 50000 },
      ],
    });
    const rates = { [today]: { USD: 1, VND: 25000 } };
    expect(dashboardMonth(rows, "USD", rates).totals).toEqual({
      income: 50,
      expense: 12,
      net: 38,
    });
    expect(
      dashboardBalance(rows, [rent], "USD", rates, today, new Set()).total,
    ).toBe(146);
  });
  it("skips paid reminders and never treats an unknown payment as zero", () => {
    const old = { ...rent, id: "old", next_due_on: "2026-12-01" };
    const paid = { ...entry("expense", 425), recurringId: old.id };
    const rows = [entry("equity", 500), paid];
    expect(balance(rows, [old, rent]).payments).toMatchObject({
      pending: [rent],
      total: 425,
      left: -350,
    });
    for (const unknown of [
      { amount: null },
      { currency: null },
      { currency: "EUR" },
    ]) {
      expect(
        balance(rows, [rent, { ...rent, id: "other", ...unknown }]).payments,
      ).toMatchObject({ total: null, left: null });
    }
  });
});

describe("Dashboard decisions", () => {
  const expense = (
    date: string,
    amount: number,
    note = "Food",
    currency = "USD",
  ) => ({
    ...entry("expense", amount, "manual", currency, date),
    note,
  });
  it("combines purchases by trimmed description and shows all groups without double counting tags", () => {
    const rows = [
      expense(today, 420, "Rent"),
      ...Array.from({ length: 8 }, (_, i) => ({
        ...expense(today, 48, i % 2 ? "Coto" : " Coto "),
        id: String(i),
        tags: ["food", "home"],
      })),
      expense("2026-12-01", 96, " "),
      expense("2026-12-12", 300, "coto"),
      entry("income", 1000),
      entry("equity", 50),
    ];
    const { breakdown, totals } = month(rows);
    expect(totals?.expense).toBe(1200);
    expect(breakdown).toMatchObject({
      total: 1200,
      groups: [
        { label: "Rent", amount: 420 },
        { label: "Coto", amount: 384 },
        { label: "coto", amount: 300 },
        { label: null, amount: 96 },
      ],
    });
    expect(breakdown?.groups[1].items).toHaveLength(8);
  });
  it("masks money copied into ordinary expenses and reminder titles only in private mode", () => {
    const note = "ATM withdrawal · 250.00 USD";
    const duplicate = expense(today, 250, note);
    const group = month([duplicate]).breakdown!.groups[0];
    for (const text of [
      expenseName(group.label),
      group.items[0].note,
      "ATM withdrawal · ₫5,000,000 VND",
      "Trip · 100.00 ARS · 250.00 USD",
    ]) {
      expect(dashboardLabel(text, true)).not.toMatch(/[0-9]/);
      expect(dashboardLabel(text, false)).toBe(text);
    }
    expect(dashboardLabel("Trip · NYC 2024", true)).toBe("Trip · NYC 2024");
  });
  it("keeps generated withdrawal amounts out of groups, details and comparisons", () => {
    const row = expense(today, 250, "ATM withdrawal · 250.00 USD");
    row.lines[0].role = "withdrawal";
    const previous = expense("2026-11-20", 5);
    for (const tags of [[], ["cash"]]) {
      const current = { ...row, tags };
      const label = tags.length ? "#cash" : "ATM withdrawal";
      expect(month([current]).breakdown?.groups[0]).toMatchObject({
        label,
        items: [{ note: "ATM withdrawal", amount: 250 }],
      });
      expect(compare([current, previous])?.driver?.label).toBe(label);
    }
    expect(row.note).toBe("ATM withdrawal · 250.00 USD");
    const regular = expense(today, 25, "Lunch · 25.00 USD");
    expect(month([regular]).breakdown?.groups[0].label).toBe(regular.note);
  });
  it("counts a split expense once and converts each part at its own rate", () => {
    const row = expense(today, 50000, "Grab", "VND");
    row.lines.push({
      ...row.lines[1],
      id: "fee",
      amount: 30000,
      occurredOn: "2026-12-01",
    });
    const result = dashboardMonth([row, expense(today, 7, "Cafe")], "USD", {
      [today]: { VND: 25000, USD: 1 },
      "2026-12-01": { VND: 30000, USD: 1 },
    });
    expect(result.breakdown).toMatchObject({
      total: 10,
      groups: [
        { label: "Cafe", amount: 7 },
        { label: "Grab", amount: 3, items: [{ amount: 3 }] },
      ],
    });
  });
  it("keeps tied expenses distinct and never invents descriptions or percentages", () => {
    const first = expense(today, 5, "Other expenses");
    const second = expense("2026-12-05", 5, "Market");
    const blank = expense("2026-12-02", 5, " ");
    expect(
      month([blank, second, first]).breakdown?.groups.map((g) => g.label),
    ).toEqual(["Other expenses", "Market", null]);
    expect(month([blank]).breakdown?.proportional).toBe(false);
    expect(month([first]).breakdown?.proportional).toBe(false);
    expect(month([entry("income", 42)]).breakdown).toBeNull();
    expect(
      month([first, expense(today, -1, "Credit")]).breakdown,
    ).toMatchObject({ proportional: false });
  });
  const compare = (rows: Movement[], month = "2026-12", date = today) =>
    spendingChange(
      rows,
      monthMovements(rows, ALL_SOURCES, month),
      month,
      date,
      "USD",
      {},
    );

  it("shows the monthly result independently of available cash", () => {
    const salary = entry("income", 2000);
    expect(month([salary, entry("expense", 1700)])).toMatchObject({
      spentPercent: 85,
      totals: { net: 300 },
    });
    expect(month([salary, entry("expense", 2420)])).toMatchObject({
      spentPercent: 121,
      totals: { net: -420 },
    });
    expect(month([entry("expense", 25)]).spentPercent).toBeNull();
    expect(month([salary]).spentPercent).toBe(0);
    expect(month([salary, entry("expense", 2000)]).spentPercent).toBe(100);
  });
  it("uses one explicit tag, falls back to descriptions and preserves every purchase", () => {
    const rows = [
      { ...expense(today, 25, "Grab"), tags: ["Food"] },
      { ...expense(today, 50, "Cafe"), tags: ["Food"] },
      expense(today, 50, "Grab"),
      ...Array.from({ length: 7 }, (_, i) => expense(today, 10, String(i))),
    ];
    const result = month(rows).breakdown!;
    expect(result.groups).toHaveLength(9);
    expect(result.groups[0]).toMatchObject({ label: "#Food", amount: 75 });
    expect(result.groups[1]).toMatchObject({ label: "Grab", amount: 50 });
    expect(result.groups.flatMap((g) => g.items)).toHaveLength(10);
    expect(result.total).toBe(195);
    expect(
      compare([
        ...rows,
        { ...expense("2026-11-10", 15, "Lunch"), tags: ["Food"] },
      ])?.driver,
    ).toEqual({ label: "#Food", change: 60 });
  });
  it("shows plain tag names without merging tags with descriptions", () => {
    const rows = [
      { ...expense(today, 30, "Cafe"), tags: ["restaurants"] },
      expense(today, 20, "restaurants"),
      expense(today, 10, "#1 Diner"),
    ];
    const groups = month(rows).breakdown!.groups;
    expect(groups.map((g) => expenseName(g.label))).toEqual([
      "Restaurants",
      "restaurants",
      "#1 Diner",
    ]);
    expect(expenseName(null)).toBe("No description");
    expect(expenseName("#Café")).toBe("Café");
    expect(expenseName("#ATM")).toBe("ATM");
    expect(
      expenseName(
        compare([...rows, expense("2026-11-02", 5, "Tea")])!.driver!.label,
      ),
    ).toBe("Restaurants");
  });
  it("compares the same days, ignoring later purchases and grouping repeated labels", () => {
    expect(
      compare([
        expense("2026-11-01", 100),
        expense("2026-11-28", 90),
        expense("2026-12-10", 40),
        expense("2026-12-25", 75),
        expense("2026-12-21", 5, "Bus"),
        expense("2026-12-31", 1000),
      ]),
    ).toEqual({
      previous: "2026-11",
      days: 26,
      delta: 20,
      percent: 20,
      driver: { label: "Food", change: 15 },
    });
  });
  it("caps a partial month at the previous February and uses whole closed months", () => {
    const rows = [
      expense("2024-02-29", 60),
      expense("2024-03-05", 30),
      expense("2024-03-30", 45),
    ];
    expect(compare(rows, "2024-03", "2024-03-30")).toMatchObject({
      days: 29,
      delta: -30,
      percent: 50,
    });
    expect(compare(rows, "2024-03")).toMatchObject({ days: null, delta: 15 });
  });
  it("keeps overrides in the assigned period, never guesses a missing denominator or rate", () => {
    const now = expense(today, 50);
    expect(compare([now])).toBeNull();
    expect(
      compare([now, expense("2026-11-20", 20000, "Taxi", "VND")]),
    ).toBeNull();
    expect(
      compare([now, { ...expense("2026-10-10", 50), budgetMonth: "2026-11" }]),
    ).toMatchObject({ delta: 0, driver: null });
    expect(compare([now], "2027-01")).toBeNull();
  });
});

describe("Current month payments", () => {
  const opening = entry("equity", 500);
  const earlier = { ...rent, id: "earlier", next_due_on: "2026-11-30" };
  const later = { ...rent, id: "later", next_due_on: "2027-01-01" };
  const dueToday = { ...rent, id: "today", amount: 75, next_due_on: today };

  it("identifies the first uncovered due date, never guesses from partial amounts", () => {
    const first = {
      ...rent,
      id: "phone",
      amount: 100,
      next_due_on: "2026-12-28",
    };
    const next = {
      ...rent,
      id: "card",
      amount: 200,
      next_due_on: "2026-12-30",
    };
    const cash = entry("equity", 250);
    expect(balance([cash], [rent, first, next]).payments).toMatchObject({
      firstShortOn: next.next_due_on,
      left: -475,
    });
    expect(
      balance([cash], [{ ...rent, amount: null }, first, next]).payments
        .firstShortOn,
    ).toBeNull();
    expect(balance([opening], [next, first]).payments.firstShortOn).toBeNull();
    expect(
      balance([entry("income", 200)], [rent]).payments.firstShortOn,
    ).toBeNull();
  });

  it("combines payments on the same date and suppresses incomplete projections", () => {
    const power = { ...dueToday, id: "power", amount: 50 };
    const result = balance([opening], [power, dueToday, rent]).payments;
    expect(result).toMatchObject({
      total: 550,
      left: -50,
      firstShortOn: rent.next_due_on,
    });
    expect(
      balance([opening], [power, { ...rent, amount: null }]).payments.left,
    ).toBeNull();
  });
  it("flags only payments beyond the available balance in display order", () => {
    const bills = [
      dueToday,
      { ...rent, id: "second", amount: 425 },
      { ...rent, id: "third", amount: 5 },
    ];
    expect(balance([opening], bills).payments.firstShortIndex).toBe(2);
    expect(
      balance([opening], bills.slice(0, 2)).payments.firstShortIndex,
    ).toBeNull();
    expect(
      balance([opening], [...bills, { ...rent, amount: null }]).payments
        .firstShortIndex,
    ).toBeNull();
    expect(
      balance([entry("income", 50)], bills).payments.firstShortIndex,
    ).toBeNull();
  });
  it("includes overdue dates in this month, today and month end in date order", () => {
    const overdue = {
      ...rent,
      id: "overdue",
      amount: 20,
      next_due_on: "2026-12-01",
    };
    expect(
      balance([opening], [later, rent, earlier, dueToday, overdue]).payments,
    ).toMatchObject({
      earlier: [earlier],
      pending: [overdue, dueToday, rent],
      later,
      total: 520,
      left: -20,
    });
  });

  it("keeps old reminders and the next month outside the coverage calculation", () => {
    expect(balance([opening], [earlier, later]).payments).toMatchObject({
      pending: [],
      earlier: [earlier],
      later,
      total: 0,
      left: null,
    });
    expect(balance([opening], []).payments).toMatchObject({
      pending: [],
      earlier: [],
      left: null,
    });
  });

  it("distinguishes exact coverage from an unknown starting balance", () => {
    expect(balance([opening], [rent, dueToday]).payments.left).toBe(0);
    expect(
      balance([entry("income", 600)], [rent, dueToday]).payments,
    ).toMatchObject({ total: 500, left: null });
  });

  it("uses today's rates and ignores future income and held funds", () => {
    const rows = [
      opening,
      entry("equity", 900, "deposit"),
      entry("income", 250, "bank", "USD", "2026-12-28"),
    ];
    const rates = {
      [today]: { USD: 1, VND: 25000 },
      "2026-12-28": { USD: 1, VND: 30000 },
    };
    const bill = { ...dueToday, amount: 500000, currency: "VND" };
    const result = dashboardBalance(
      rows,
      [rent, bill],
      "USD",
      rates,
      today,
      new Set(["deposit"]),
    );
    expect(result.payments).toMatchObject({ total: 445, left: 55 });
  });

  it("projects weekly dates from a previous month only through the last installment", () => {
    const weekly = { ...earlier, amount: 10, frequency: "WEEKLY" as const };
    expect(balance([opening], [weekly]).payments).toMatchObject({
      pending: [7, 14, 21, 28].map((day) => ({
        next_due_on: "2026-12-" + String(day).padStart(2, "0"),
      })),
      total: 40,
      earlier: [weekly],
    });
    const limited = { ...weekly, installments_paid: 1, installments_total: 4 };
    expect(balance([opening], [limited]).payments.total).toBe(20);
  });

  it("does not use a previous payment after the due date was edited", () => {
    const bill = {
      ...rent,
      amount: 50,
      last_paid_on: "2026-11-24",
      next_due_on: "2026-12-22",
    };
    const paid = {
      ...entry("expense", 50, "bank", "USD", "2026-11-24"),
      recurringId: bill.id,
    };
    expect(balance([entry("equity", 80), paid], [bill]).payments).toMatchObject(
      { pending: [bill], total: 50, left: -20 },
    );
  });

  it.each(["MONTHLY", "WEEKLY"] as const)(
    "matches each expense to only one %s payment and honors explicit links",
    (frequency) => {
      const first = {
        ...rent,
        frequency,
        amount: 50,
        label: "Internet",
        next_due_on: "2026-12-22",
        installments_total: 1,
      };
      const second = { ...first, id: "other", next_due_on: "2026-12-23" };
      const expense = {
        ...entry("expense", 50, "bank", "USD", "2026-12-24"),
        note: "Internet",
      };
      const bills = [second, first];
      expect(
        balance([entry("equity", 80), expense], bills).payments,
      ).toMatchObject({ pending: [second], total: 50, left: -20 });
      const linked = { ...expense, id: "linked", recurringId: first.id };
      expect(
        balance([opening, expense, linked], bills).payments.pending,
      ).toEqual([]);
      expect(
        balance([opening, linked, expense], bills).payments.pending,
      ).toEqual([]);
    },
  );

  it("reserves the only payment inside a weekly window before matching a monthly bill", () => {
    const monthly = {
      ...rent,
      amount: 50,
      label: "Internet",
      next_due_on: "2026-12-01",
    };
    const weekly = {
      ...monthly,
      id: "weekly",
      frequency: "WEEKLY" as const,
      installments_total: 1,
      next_due_on: "2026-12-02",
    };
    const paid = (date: string) => ({
      ...entry("expense", 50, "bank", "USD", date),
      id: date,
      note: "Internet",
    });
    const early = paid("2026-12-02");
    const late = paid("2026-12-12");
    const bills = [monthly, weekly];
    expect(balance([opening], bills).payments.pending).toEqual(bills);
    for (const history of [
      [early, late],
      [late, early],
    ]) {
      expect(balance([opening, ...history], bills).payments.pending).toEqual(
        [],
      );
    }
    expect(balance([opening, late], bills).payments.pending).toEqual([weekly]);
  });

  it("counts weekly dates once, respecting installments and inactive records", () => {
    const weekly = {
      ...rent,
      frequency: "WEEKLY" as const,
      next_due_on: "2026-12-17",
      amount: 10,
    };
    const inactive = { ...rent, id: "off", active: false };
    const complete = {
      ...rent,
      id: "done",
      installments_paid: 3,
      installments_total: 3,
    };
    expect(
      balance([opening], [weekly, inactive, complete]).payments,
    ).toMatchObject({
      pending: [
        { next_due_on: "2026-12-17" },
        { next_due_on: "2026-12-24" },
        { next_due_on: "2026-12-31" },
      ],
      total: 30,
      left: 470,
    });
    const last = { ...weekly, installments_total: 3, installments_paid: 2 };
    expect(balance([opening], [last]).payments.total).toBe(10);
  });

  it("applies one matching expense to just its weekly occurrence", () => {
    const weekly = {
      ...rent,
      frequency: "WEEKLY" as const,
      next_due_on: "2026-12-17",
      last_paid_on: "2026-12-10",
      amount: 10,
    };
    const previous = {
      ...entry("expense", 10, "bank", "USD", "2026-12-10"),
      recurringId: weekly.id,
    };
    const payment = {
      ...entry("expense", 10, "bank", "USD", "2026-12-24"),
      recurringId: weekly.id,
    };
    expect(
      balance([opening, previous, payment], [weekly]).payments,
    ).toMatchObject({
      pending: [{ next_due_on: "2026-12-17" }, { next_due_on: "2026-12-31" }],
      total: 20,
      left: 460,
    });
  });

  it("does not deduct a payment twice or let an old payment cover its next date", () => {
    const paid = { ...entry("expense", 75), recurringId: dueToday.id };
    const scheduled = {
      ...entry("expense", 425, "bank", "USD", "2026-12-31"),
      recurringId: rent.id,
    };
    const result = balance([opening, paid, scheduled], [dueToday, rent]);
    expect(result.total).toBe(425);
    expect(result.payments).toMatchObject({
      pending: [rent],
      total: 425,
      left: 0,
    });
  });
});

describe("Dashboard six-month navigation", () => {
  it("keeps the selected month on the chart across boundaries", () => {
    const windowFor = (month: string) =>
      trendWindow("2026-12", month, "2025-10", "2026-12");
    expect(windowFor("2026-07")).toEqual({
      start: "2026-07",
      end: "2026-12",
      previous: "2026-01",
      next: null,
    });
    expect(windowFor("2026-06")).toEqual({
      start: "2026-01",
      end: "2026-06",
      previous: "2025-12",
      next: "2026-12",
    });
    expect(windowFor("2026-01").previous).toBe("2025-10");
    expect(windowFor("2025-10").previous).toBeNull();
  });
  it("anchors periods to this month across years and respects future budget months", () => {
    expect(trendWindow("2026-03", "2025-11", "2025-10", "2026-04")).toEqual({
      start: "2025-10",
      end: "2026-03",
      previous: null,
      next: "2026-04",
    });
    expect(trendWindow("2026-03", "2026-04", "2026-03", "2026-04")).toEqual({
      start: "2026-04",
      end: "2026-09",
      previous: "2026-03",
      next: null,
    });
  });
});

describe("Dashboard commitments", () => {
  const loan = {
    id: "loan",
    creditor: "Bank",
    currency: "USD",
    balance: 1000,
    starting: 1000,
    history: [],
    paid: 0,
    nextDue: { on: rent.next_due_on, amount: 425 },
  };
  const fund = emergencyFund(
    [{ source: "bank", currency: "USD", target: 200000, balance: 500000 }],
    null,
    { movements: [], ratesByDate: {} },
    "USD",
    today,
  );
  const evaluate = (reminderId?: string, reserve: typeof fund | null = fund) =>
    dashboardBalance(
      [entry("equity", 5000)],
      [rent],
      "USD",
      {},
      today,
      new Set(),
      [{ ...loan, reminderId }],
      reserve,
    );
  it("keeps the full balance without any reserves", () => {
    const empty = emergencyFund(
      [],
      null,
      { movements: [], ratesByDate: {} },
      "USD",
      today,
    );
    expect(evaluate(undefined, empty)).toMatchObject({
      total: 5000,
      payments: { left: 4150 },
    });
    expect(evaluate("rent", empty).payments.left).toBe(4575);
  });
  it("reserves only the funded amount and keeps equal unlinked bills distinct", () => {
    const { total, payments } = evaluate();
    expect(total).toBe(3000);
    expect(payments.pending).toHaveLength(2);
    expect(payments.left).toBe(2150);
    expect(evaluate(undefined, { ...fund, funded: 1500 }).total).toBe(3500);
  });
  it("counts a confirmed installment once, even when its reminder still has the old amount", () => {
    expect(evaluate("rent").payments.left).toBe(2575);
    const partial = dashboardBalance(
      [entry("equity", 4960)],
      [rent],
      "USD",
      {},
      today,
      new Set(),
      [
        {
          ...loan,
          reminderId: "rent",
          balance: 960,
          paid: 40,
          nextDue: { on: rent.next_due_on, amount: 385 },
        },
      ],
      fund,
    );
    expect(partial.payments.total).toBe(385);
    expect(partial.payments.left).toBe(2575);
  });
  it("withholds available balances when the reserve or its conversion cannot be read", () => {
    for (const reserve of [
      null,
      { ...fund, funded: null },
      { ...fund, currency: "EUR" },
      { ...fund, asOf: "2026-12-25" },
    ]) {
      const { total, payments } = evaluate("rent", reserve);
      expect(total).toBeNull();
      expect(payments.left).toBeNull();
    }
  });
});

describe("Linked weekly installments", () => {
  function forecast(
    balance: number | null,
    amount: number,
    count = 4,
    start = "2026-12-04",
  ) {
    const reminder = {
      ...rent,
      frequency: "WEEKLY" as const,
      installments_total: count,
      amount,
      next_due_on: start,
    };
    const debt = {
      id: "weekly",
      creditor: "Bank",
      reminderId: reminder.id,
      installmentAmount: 100,
      currency: "USD",
      starting: 400,
      balance,
      paid: 100 - amount,
      history: [],
      nextDue: { on: start, amount },
    };
    return dashboardBalance(
      [entry("equity", 250, "bank", "USD", "2026-12-01")],
      [reminder],
      "USD",
      {},
      "2026-12-01",
      new Set(),
      [debt],
    ).payments;
  }

  it("keeps the full schedule after linking and a partial payment", () => {
    expect(forecast(400, 100)).toMatchObject({
      total: 400,
      left: -150,
      firstShortOn: "2026-12-18",
      pending: [4, 11, 18, 25].map((day) => ({
        next_due_on: "2026-12-" + String(day).padStart(2, "0"),
      })),
    });
    expect(forecast(360, 60).pending.map((row) => row.amount)).toEqual([
      60, 100, 100, 100,
    ]);
    expect(forecast(360, 60).total).toBe(360);
  });

  it("caps future weeks at the principal, installment count and month boundary", () => {
    expect(forecast(185, 60).pending.map((row) => row.amount)).toEqual([
      60, 100, 25,
    ]);
    expect(forecast(null, 60, 2).total).toBe(160);
    expect(forecast(400, 100, 4, "2026-12-25").total).toBe(100);
    const overdue = forecast(260, 60, 4, "2026-11-27");
    expect(overdue.earlier).toHaveLength(1);
    expect(overdue.total).toBe(200);
  });
});

it("subtracts reserves before rounding foreign balances for display", () => {
  const ratesByDate = { [today]: { USD: 1, VND: 25000 } };
  const fund = emergencyFund(
    [{ source: "bank", currency: "VND", target: 25000100, balance: 25000200 }],
    null,
    { movements: [], ratesByDate },
    "USD",
    today,
  );
  const result = dashboardBalance(
    [entry("equity", 25000200, "bank", "VND")],
    [{ ...rent, amount: 0.01 }],
    "USD",
    ratesByDate,
    today,
    new Set(),
    [],
    fund,
  );
  expect(result.total).toBeCloseTo(0.004, 8);
  expect(result.payments.left).toBe(-0.01);
  expect(result.payments.firstShortIndex).toBe(0);
});

it("keeps the next unpaid occurrence visible when the previous one was paid very late", () => {
  const payment = { ...entry("expense", 425), recurringId: rent.id };
  const bill = {
    ...rent,
    installments_paid: 1,
    scheduled_day: 1,
    last_paid_on: today,
    next_due_on: "2026-12-01",
  };
  expect(
    balance([entry("equity", 1000), payment], [bill]).payments.pending,
  ).toMatchObject([{ id: rent.id }]);
  expect(excludePaidReminders([bill], [payment])).toEqual([bill]);
});

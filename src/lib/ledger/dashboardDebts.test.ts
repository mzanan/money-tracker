import { describe, expect, it } from "vitest";
import { debtSummary } from "./debts";
import { summarizeDebts, type DashboardDebt } from "./dashboardDebts";

const loan: DashboardDebt = {
  id: "loan",
  creditor: "Bank",
  currency: "USD",
  balance: 200,
  starting: 200,
  paid: 0,
  history: [],
  nextDue: { on: "2027-01-05", amount: 100 },
};

describe("dashboard debt overview", () => {
  it("drops settled loans even if a date remains", () => {
    expect(summarizeDebts([{ ...loan, balance: 0 }])).toEqual({
      active: [],
      next: undefined,
      totals: [],
    });
  });

  it("totals only within currencies and surfaces the earliest pending date", () => {
    const overdue = {
      ...loan,
      id: "other",
      currency: "EUR",
      nextDue: { on: "2026-11-30", amount: null },
    };
    const summary = summarizeDebts([
      loan,
      overdue,
      { ...loan, id: "third", nextDue: null },
    ]);
    expect(summary.next).toBe(overdue);
    expect(summary.totals).toEqual([
      ["USD", 400],
      ["EUR", 200],
    ]);
  });

  it("keeps an unknown balance visible without implying a complete total", () => {
    const summary = summarizeDebts([
      loan,
      { ...loan, id: "other", balance: null, nextDue: null },
    ]);
    expect(summary.active).toHaveLength(2);
    expect(summary.totals).toBeNull();
  });

  it("shows remaining principal and installment separately after a payment", () => {
    const debt = debtSummary(
      {
        id: "loan",
        creditor: "Bank",
        currency: "USD",
        known: true,
        net: "-96000",
        paid: "4000",
      },
      [{ due_on: "2027-01-05", amount_minor: 10000, paid: "4000" }],
      () => 2,
      [{ id: "payment", on: "2026-12-20", minor: 4000 }],
    );
    const summary = summarizeDebts([debt]);
    expect(summary.totals).toEqual([["USD", 960]]);
    expect(summary.next?.nextDue?.amount).toBe(60);
  });
});

import { DrawerStepContext } from "@/components/transactions/drawerStepContext";
import { matchingReminders } from "@/lib/ledger/dashboardDebts";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { dashboardBalance } from "@/lib/ledger/dashboard";
import type { RecurringPayment } from "@/types/db";
import { DashboardBalance } from "./dashboardBalance";
import { DebtProgress, PaymentHistory } from "./debtProgress";
import { DebtDetails } from "./debtDetails";

vi.mock("@/hooks/useMoney", () => ({
  useMoney: () => (n: number) => n.toFixed(2) + " USD",
}));
vi.mock("@/hooks/useHideAmounts", () => ({
  useHideAmounts: () => ({ hideAmounts: false, mask: (s: string) => s }),
}));
vi.mock("@/components/transactions/dashboardPanel", () => ({
  DashboardPanel: () => null,
}));
vi.mock("./debtForm", () => ({ DebtForm: () => null }));

const today = "2026-12-28";
const loan = {
  id: "loan",
  creditor: "Bank",
  currency: "USD",
  balance: 1000,
  starting: 1000,
  paid: 0,
  history: [],
  nextDue: { on: "2026-12-30", amount: 100 },
};
const bill = {
  id: "bill",
  active: true,
  label: "Internet",
  currency: "USD",
  amount: 23,
  next_due_on: today,
  frequency: "MONTHLY",
} as RecurringPayment;

it("keeps reminders in the drawer after partial and final debt payments", () => {
  const balance = dashboardBalance([], [bill], "USD", {}, today, new Set());
  for (const outstanding of [1000, 960, 0]) {
    const html = renderToStaticMarkup(
      createElement(DashboardBalance, {
        balance,
        debts: [{ ...loan, balance: outstanding }],
      }),
    );
    expect(html).toContain("View upcoming payments");
    expect(html).toContain("23.00 USD");
    expect(html).not.toContain("<table");
  }
});
it("keeps the installment distinct from the principal preview", () => {
  const details = (paid: number) =>
    renderToStaticMarkup(
      createElement(DebtDetails, { debt: loan, today, paid }),
    );
  const html = details(40);
  for (const value of ["1000.00 USD", "100.00 USD", "960.00 USD"])
    expect(html).toContain(value);
  expect(details(1001)).toContain("Payment exceeds");
});

it("shows progress only for a known starting balance and never rounds an open loan to 100%", () => {
  const progress = (starting: number | null, balance: number, paid: number) =>
    renderToStaticMarkup(
      createElement(DebtProgress, {
        debt: { ...loan, starting, balance, paid },
        today,
      }),
    );
  expect(progress(1000, 800, 200)).toContain("20%");
  expect(progress(null, 800, 200)).not.toContain("%");
  expect(progress(1000, 0.01, 999.99)).not.toContain("100%");
});
it("keeps the first three payments visible and offers the rest on demand", () => {
  const history = [4, 3, 2, 1].map((amount) => ({
    id: String(amount),
    amount,
    on: today,
  }));
  const html = renderToStaticMarkup(
    createElement(PaymentHistory, { debt: { ...loan, history } }),
  );
  expect(html).toContain("View all 4 payments");
  expect(html).toContain("4.00 USD");
  expect(html).not.toContain("1.00 USD");
});

it("keeps a separate-payment decision specific to the debt and reminder", () => {
  const match = { ...bill, amount: 100, next_due_on: loan.nextDue.on };
  const rows = matchingReminders(
    [
      loan,
      { ...loan, id: "other" },
      { ...loan, id: "linked", reminderId: "taken" },
    ],
    [
      match,
      { ...match, id: "second" },
      { ...match, id: "taken" },
      { ...match, id: "inactive", active: false },
      { ...match, id: "complete", installments_paid: 1, installments_total: 1 },
      { ...match, id: "eur", currency: "EUR" },
      { ...match, id: "amount", amount: 99 },
      { ...match, id: "date", next_due_on: today },
    ],
    new Set(["loan:bill"]),
  );
  expect(rows.get("loan")?.map(({ id, separate }) => [id, separate])).toEqual([
    ["bill", true],
    ["second", false],
  ]);
  expect(rows.get("other")?.every((row) => !row.separate)).toBe(true);
  expect(rows.has("linked")).toBe(false);
});

it("allows corrections on settled or active debts only with an unlinked, identifiable payment", () => {
  function showHistory(balance: number, reminderId?: string) {
    const history = [
      {
        id: "first",
        amount: 40,
        on: today,
        correction: { source: "manual", requestId: "payment" },
      },
      { id: "second", amount: 20, on: today },
    ];
    return renderToStaticMarkup(
      createElement(
        DrawerStepContext.Provider,
        { value: { push: vi.fn(), pop: vi.fn(), registerBack: vi.fn() } },
        createElement(PaymentHistory, {
          debt: { ...loan, balance, history, reminderId },
        }),
      ),
    );
  }
  for (const amount of [0, 940]) {
    expect(showHistory(amount).match(/Correct amount/g)).toHaveLength(1);
    expect(showHistory(amount, "linked")).not.toContain("Correct amount");
    expect(showHistory(amount, "linked")).toContain("locked");
  }
});

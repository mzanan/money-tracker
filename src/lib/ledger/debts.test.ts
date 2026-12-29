import { expect, it } from "vitest";

import { storageScale } from "@/lib/constants/currencies";
import { debtSummary, pendingDue } from "@/lib/ledger/debts";

function installment(month: string, paid: string) {
  return { due_on: `2027-${month}-05`, amount_minor: 10000, paid };
}

it("catches up old shortfalls first and never carries an earlier surplus into a new bill", () => {
  expect(
    pendingDue([
      installment("01", "4000"),
      installment("02", "20000"),
      installment("03", "2500"),
    ]),
  ).toEqual({ on: "2027-03-05", minor: 7500 });
});

it("never asks for more than the remaining principal after a correction", () => {
  const summary = debtSummary(
    {
      id: "id",
      creditor: "Store",
      currency: "USD",
      known: true,
      net: "-5000",
      paid: "15000",
    },
    [installment("01", "15000"), installment("02", "0")],
    storageScale,
    [{ id: "a", on: "2027-01-01", minor: 15000 }],
  );
  expect(summary.nextDue).toEqual({ on: "2027-02-05", amount: 50 });
});

it("keeps the last cent when previous payments together exceed safe integer precision", () => {
  expect(
    pendingDue([
      installment("01", "9007199254740991"),
      installment("02", "9999"),
    ]),
  ).toEqual({ on: "2027-02-05", minor: 1 });
});

import { expect, it } from "vitest";
import { rowFacts } from "./rowFacts";
import { LEDGER_KEYS } from "./accounts";
import { canMatchMovement, hasMatchingPair, matchAction } from "./matching";
import type { Movement, MovementLine } from "@/types/ledger";

const day = "2026-12-29";
function line(
  kind: MovementLine["kind"],
  key: string,
  amount: number,
  role: MovementLine["role"] = "amount",
): MovementLine {
  return {
    id: key + role,
    accountId: key,
    kind,
    key,
    currency: "USD",
    amount,
    role,
    occurredOn: day,
    legacyTxId: null,
  };
}

const debit = line("asset", "bank", -98.75);
const credit = line("asset", "manual", 98.75);
const expense: Movement = {
  id: "lunch",
  occurredOn: day,
  occurredAt: day,
  budgetMonth: null,
  note: null,
  comment: null,
  tags: [],
  recurringId: null,
  isFixed: null,
  transitDestination: null,
  externalRefs: [],
  leg: null,
  lines: [debit, line("expense", "food", 98.75)],
};

it("only offers matching with two distinct eligible rows", () => {
  expect(hasMatchingPair([expense, expense])).toBe(false);
  expect(hasMatchingPair([expense, { ...expense, id: "other" }])).toBe(true);
  for (const locked of [
    { ...expense, budgetMonth: "2027-01" },
    { ...expense, lines: [debit, credit] },
    { ...expense, lines: [debit, line("liability", "debt", 98.75)] },
    {
      ...expense,
      lines: [credit, line("equity", LEDGER_KEYS.opening, -98.75)],
    },
  ]) {
    expect(canMatchMovement(locked)).toBe(false);
    expect(hasMatchingPair([expense, { ...locked, id: "other" }])).toBe(false);
  }
});

it("does not offer to remove opposite flows from the same account", () => {
  const income = {
    ...expense,
    id: "refund",
    lines: [{ ...credit, key: debit.key }, line("income", "refund", -98.75)],
  };
  expect(hasMatchingPair([expense, income])).toBe(false);
  expect(
    hasMatchingPair([expense, { ...income, lines: [credit, income.lines[1]] }]),
  ).toBe(true);
  expect(hasMatchingPair([expense, income, { ...income, id: "next" }])).toBe(
    true,
  );
});

it("offers only the action that applies to the pair", () => {
  const bank = rowFacts(expense, "all");
  const income = { ...bank, kind: "income" as const, id: "refund" };
  expect(matchAction(bank)).toBeNull();
  expect(matchAction(bank, bank)).toBeNull();
  expect(matchAction(bank, { ...bank, id: "copy" })).toBe("duplicate");
  expect(matchAction(bank, income)).toBeNull();
  expect(matchAction(bank, { ...income, source: "manual" })).toBe("transfer");
});

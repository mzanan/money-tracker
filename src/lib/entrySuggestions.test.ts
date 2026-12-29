import { describe, expect, it } from "vitest";

import {
  buildEntrySuggestions,
  suggestionAmountFill,
} from "@/lib/entrySuggestions";
import type { Movement, MovementLine } from "@/types/ledger";

function line(
  kind: MovementLine["kind"],
  key: string,
  amount: number,
): MovementLine {
  return {
    id: `${key}-${amount}`,
    accountId: key,
    kind,
    key,
    currency: "USDT",
    amount,
    role: "amount",
    occurredOn: "2026-12-01",
    legacyTxId: null,
  };
}

function expense(
  note: string,
  externalId: string | null,
  occurredAt = "2026-12-01T10:00:00.000Z",
): Movement {
  return {
    id: `${note}-${occurredAt}`,
    occurredOn: occurredAt.slice(0, 10),
    occurredAt,
    budgetMonth: null,
    note,
    comment: null,
    tags: ["food"],
    recurringId: null,
    isFixed: null,
    transitDestination: null,
    externalRefs: externalId ? [{ origin: "bybit", externalId }] : [],
    lines: [line("asset", "bybit", -12.5), line("expense", "Food", 12.5)],
    leg: null,
  };
}

const SYNCED_ID = "f:USDT:1764583200:O:12.5:Bybit Pay";

describe("entry suggestions", () => {
  it("learns a renamed synced payment without its amount", () => {
    const [suggestion] = buildEntrySuggestions([
      expense("Highlands Coffee", SYNCED_ID),
    ]);
    expect(suggestion).toMatchObject({
      note: "Highlands Coffee",
      kind: "expense",
      amount: null,
      tags: ["food"],
    });
  });

  it("skips a synced payment that keeps its default description", () => {
    expect(buildEntrySuggestions([expense("Bybit Pay", SYNCED_ID)])).toEqual(
      [],
    );
  });

  it("keeps the amount of a manual entry", () => {
    const [suggestion] = buildEntrySuggestions([expense("Pho", null)]);
    expect(suggestion.amount).toBe(12.5);
  });

  it("prefers the newest manual entry over a newer synced payment", () => {
    const manual = expense("Grab", null, "2026-11-01T10:00:00.000Z");
    const synced = {
      ...expense("Grab", SYNCED_ID, "2026-12-05T10:00:00.000Z"),
      tags: [],
      lines: [line("asset", "bybit", 3), line("income", "Cashback", -3)],
    };
    for (const order of [
      [manual, synced],
      [synced, manual],
    ]) {
      const [suggestion] = buildEntrySuggestions(order);
      expect(suggestion).toMatchObject({
        kind: "expense",
        amount: 12.5,
        tags: ["food"],
        count: 2,
      });
    }
  });

  it("skips CSV imports", () => {
    expect(buildEntrySuggestions([expense("Grab", "csv:wise:abc")])).toEqual(
      [],
    );
  });

  it("leaves an invalid amount untouched when applying a suggestion", () => {
    expect(
      suggestionAmountFill(
        { amount: 5, currency: "USD" },
        { amount: null, filledAmount: null, currencies: ["USD"] },
      ),
    ).toBeNull();
  });

  it("clears an amount filled by an earlier suggestion", () => {
    expect(
      suggestionAmountFill(
        { amount: null, currency: "USDT" },
        { amount: "5", filledAmount: "5", currencies: ["USDT"] },
      ),
    ).toEqual({ amount: "", currency: null });
    expect(
      suggestionAmountFill(
        { amount: null, currency: "USDT" },
        { amount: "7", filledAmount: "5", currencies: ["USDT"] },
      ),
    ).toBeNull();
  });
});

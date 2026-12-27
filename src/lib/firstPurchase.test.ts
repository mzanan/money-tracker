import { describe, expect, it } from "vitest";

import { ALL_SOURCES } from "@/lib/constants/sources";
import type { Movement } from "@/types/ledger";
import { firstPurchase } from "./firstPurchase";
import { emptyDraft } from "./ledger/posting";

type Ledger = Parameters<typeof firstPurchase>[0];
const empty: Ledger = {
  today: "2026-12-26",
  yearMonth: "2026-12",
  oldest: null,
  newest: null,
  movements: [],
  balances: [],
};
const cash = {
  key: "manual",
  kind: "asset",
  currency: "VND",
  amount: -89000,
  hasFlow: true,
} as const;
const line = {
  occurredOn: empty.today,
  role: "amount" as const,
  legacyTxId: null,
  currency: cash.currency,
};
const purchase: Movement = {
  ...emptyDraft(empty.today),
  id: "lunch",
  transitDestination: null,
  leg: null,
  externalRefs: [],
  lines: [
    {
      ...line,
      id: "1",
      accountId: "a",
      key: cash.key,
      kind: cash.kind,
      amount: cash.amount,
    },
    {
      ...line,
      id: "2",
      accountId: "b",
      key: "food",
      kind: "expense",
      amount: -cash.amount,
    },
  ],
};
const spent: Ledger = {
  ...empty,
  oldest: empty.yearMonth,
  newest: empty.yearMonth,
  movements: [purchase],
  balances: [cash],
};
const guide = (ledger: Ledger, selected = ALL_SOURCES) =>
  firstPurchase(ledger, selected, ["manual", "wise"]);

describe("first purchase on Home", () => {
  it("uses the same account as the expense form", () => {
    expect(guide(empty)).toEqual({ stage: "new", source: "manual" });
    expect(guide(empty, "wise")).toEqual({ stage: "new", source: "wise" });
    expect(firstPurchase(empty, ALL_SOURCES, [])).toBeNull();
  });

  it("does not prompt to add an existing opening balance", () => {
    const ledger = {
      ...spent,
      movements: [],
      balances: [{ ...cash, amount: 100000, hasFlow: false }],
    };
    expect(guide(ledger)).toBeNull();
    expect(guide(ledger, "wise")).toBeNull();
  });

  it("offers a late opening in the first expense currency on the matching account", () => {
    expect(guide(spent)).toEqual({
      stage: "spent",
      id: purchase.id,
      source: "manual",
      currency: "VND",
    });
    expect(guide(spent, "wise")).toBeNull();
  });

  it("skips historical months, returning users and imports", () => {
    expect(guide({ ...empty, yearMonth: "2026-11" })).toBeNull();
    expect(guide({ ...empty, oldest: "2026-11" })).toBeNull();
    expect(guide({ ...spent, oldest: "2026-11" })).toBeNull();
    expect(
      guide({ ...spent, movements: [purchase, { ...purchase, id: "dinner" }] }),
    ).toBeNull();
    expect(
      guide({
        ...spent,
        movements: [
          {
            ...purchase,
            externalRefs: [{ origin: "wise", externalId: "csv:1" }],
          },
        ],
      }),
    ).toBeNull();
  });
});

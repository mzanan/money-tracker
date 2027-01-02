import { describe, expect, it } from "vitest";
import { accountCurrencyOptions } from "./accountCurrencies";
import { fromMinor } from "./ledger/amounts";
import { transferPosting } from "./ledger/builders";
import { splitLegsByDate } from "./ledger/movements";
import { emptyDraft } from "./ledger/posting";
import { scaleResolver } from "./ledger/scale";
import { periodTotals } from "./ledger/scope";
import { mirrorRef } from "./ledger/edits";
import {
  initialRoute,
  moveDestinations,
  retainedMoveCurrencies,
  moveCosts,
  moveBreakdown,
  quoteMove,
  remainingMoveFee,
  transferChange,
} from "./moneyMove";
import type { Movement } from "@/types/ledger";

const base = {
  sent: "100",
  received: "98",
  currency: "USD",
  target: "USD",
  automatic: true,
  pending: false,
  fees: [],
};
const date = "2026-12-30";
const scaleOf = scaleResolver([]);

function posted(
  receivedOn: string | null,
  originFee: number,
  destinationFee: number,
): Movement {
  const sent = { amount: 100 - originFee, currency: "USD" };
  return {
    ...emptyDraft(date),
    id: "move",
    leg: null,
    transitDestination: receivedOn ? null : "manual",
    lines: transferPosting({
      origin: "bank",
      destination: "manual",
      sent,
      received: sent,
      originFee,
      destinationFee,
      sentOn: date,
      receivedOn,
      scaleOf,
    }).map(({ account, amount, ...line }, index) => ({
      ...account,
      ...line,
      id: String(index),
      accountId: account.key,
      amount: fromMinor(amount, scaleOf(account.currency)),
    })),
  };
}

describe("Moving money on Home", () => {
  it("allows held accounts only as transfer targets and withdrawals only into Cash", () => {
    const targets = ["manual", "deposit"];
    expect(initialRoute(["manual"], "all", "transfer", targets)).toEqual({
      from: "manual",
      to: "deposit",
    });
    expect(
      moveDestinations(
        ["manual", "bank", "wise", "deposit"],
        "bank",
        "withdrawal",
      ),
    ).toEqual(["manual"]);
    expect(moveDestinations(targets, "manual", "transfer")).toEqual([
      "deposit",
    ]);
  });
  it("keeps payment currencies available with a single display preference", () => {
    for (const allowed of [undefined, []]) {
      const options = accountCurrencyOptions(allowed, ["USD"]);
      expect(options[0]).toBe("USD");
      expect(options).toContain("VND");
      expect(new Set(options).size).toBe(options.length);
    }
    expect(accountCurrencyOptions(["EUR"], ["USD"])).toEqual(["EUR"]);
  });
  it("retains actual currency codes on both sides or invalidates the amounts", () => {
    const multi = ["USD", "VND"];
    const vnd = accountCurrencyOptions(["VND"], ["USD"]);
    expect(vnd).toEqual(["VND"]);
    expect(retainedMoveCurrencies("VND", "VND", multi, multi)).toEqual({
      currency: "VND",
      target: "VND",
    });
    expect(retainedMoveCurrencies("USD", "VND", multi, vnd)).toEqual({
      currency: "USD",
      target: "VND",
    });
    expect(retainedMoveCurrencies("VND", "USD", ["USD"], multi)).toBeNull();
    expect(retainedMoveCurrencies("USD", "USD", multi, vnd)).toBeNull();
  });
  it("combines fees only when the two currencies match", () => {
    expect(
      moveCosts({ origin: 1.25, destination: 0.75 }, "USD", "USD"),
    ).toEqual([{ amount: 2, currency: "USD" }]);
    expect(
      moveCosts({ origin: 1.25, destination: 25000 }, "USD", "VND"),
    ).toEqual([
      { amount: 1.25, currency: "USD" },
      { amount: 25000, currency: "VND" },
    ]);
  });
  it("flags a missing fee rate even when other expenses are valued", () => {
    const usd = posted(date, 1.25, 0);
    const vnd = posted(date, 1, 0);
    vnd.lines = vnd.lines.map((line) => ({
      ...line,
      currency: "VND",
      amount: line.amount * 25000,
    }));
    for (const rows of [[vnd], [usd, vnd, vnd]]) {
      expect(
        periodTotals(rows, "all", "USD", { [date]: { USD: 1 } })
          .unratedExpenses,
      ).toEqual(["VND"]);
    }
    expect(
      periodTotals([usd], "all", "VND", { [date]: { USD: 1 } }).unratedExpenses,
    ).toEqual(["VND"]);
    expect(periodTotals([vnd], "all", "USD", {}).unratedExpenses).toEqual([
      "VND",
      "USD",
    ]);
    expect(
      periodTotals([usd, vnd], "all", "USD", {
        [date]: { USD: 1, VND: 25000 },
      }),
    ).toEqual({ income: 0, expense: 2.25, net: -2.25 });
  });
  it("selects the bank for a two-account transfer regardless of account order", () => {
    for (const sources of [
      ["manual", "bank"],
      ["bank", "manual"],
    ]) {
      expect(initialRoute(sources, "all", "transfer")).toEqual({
        from: "bank",
        to: "manual",
      });
      expect(initialRoute(sources, "manual", "transfer")).toEqual({
        from: "manual",
        to: "bank",
      });
      expect(initialRoute(sources, "manual", "withdrawal")).toEqual({
        from: "bank",
        to: "manual",
      });
    }
  });
  it("asks for the source instead of guessing among banks", () => {
    const sources = ["manual", "bank", "wise"];
    expect(initialRoute(sources, "all", "withdrawal")).toEqual({
      from: "",
      to: "manual",
    });
    expect(initialRoute(sources, "all", "transfer")).toEqual({
      from: "",
      to: "",
    });
    expect(initialRoute(sources, "wise", "transfer")).toEqual({
      from: "wise",
      to: "",
    });
  });
  it("posts the difference once and counts only the fee in spending", () => {
    const quote = quoteMove(base);
    expect(quote).toMatchObject({
      total: 100,
      credit: 98,
      entries: [{ payer: "origin", amount: 2 }],
    });
    const transaction = posted(date, 2, 0);
    expect(moveBreakdown(transaction)).toEqual({
      sent: { amount: 100, currency: "USD" },
      received: { amount: 98, currency: "USD" },
      fees: [{ amount: 2, currency: "USD" }],
    });
    expect(periodTotals([transaction], "all", "USD", {}).expense).toBe(2);
    expect(periodTotals([transaction], "bank", "USD", {}).expense).toBe(100);
    expect(periodTotals([transaction], "manual", "USD", {}).income).toBe(98);
  });
  it("keeps the same fee when split across accounts", () => {
    const quote = quoteMove({
      ...base,
      automatic: false,
      fees: [
        { amount: 1.25, payer: "origin" },
        { amount: 0.75, payer: "destination" },
      ],
    });
    expect(quote.credit).toBe(98);
    expect(moveBreakdown(posted(date, 1.25, 0.75))).toMatchObject({
      sent: { amount: 100 },
      received: { amount: 98 },
      fees: [{ amount: 2, currency: "USD" }],
    });
  });
  it("defaults the received amount to the debit when there is no fee", () => {
    expect(quoteMove({ ...base, received: "" })).toMatchObject({
      credit: 100,
      entries: [],
    });
  });
  it.each([
    ["0", ""],
    ["100", "0"],
    ["100", "120"],
    ["1.231", "1"],
    ["100", "98.234"],
  ])("rejects invalid total %s or credit %s", (sent, received) => {
    expect(quoteMove({ ...base, sent, received }).error).toBeTruthy();
  });
  it("does not infer fees from the difference across currencies", () => {
    expect(
      quoteMove({ ...base, target: "VND", received: "2450000" }),
    ).toMatchObject({ credit: 2450000, entries: [] });
    expect(
      quoteMove({ ...base, target: "VND", received: "" }).error,
    ).toBeTruthy();
    expect(
      quoteMove({ ...base, target: "VND", received: "2.5" }).error,
    ).toBeTruthy();
  });
  it("respects currency precision when computing an included fee", () => {
    expect(
      quoteMove({ ...base, sent: "12.90", received: "12.89" }).charges?.origin,
    ).toBe(0.01);
    expect(
      quoteMove({
        ...base,
        currency: "USDT",
        target: "USDT",
        sent: "1",
        received: "0.999999",
      }).charges?.origin,
    ).toBe(0.000001);
  });
  it("leaves no zero or negative credit", () => {
    expect(
      quoteMove({
        ...base,
        automatic: false,
        fees: [{ amount: 100, payer: "origin" }],
      }).error,
    ).toBeTruthy();
  });
  it("never shows funds as received for a pending or split leg", () => {
    expect(quoteMove({ ...base, pending: true }).credit).toBeNull();
    expect(
      quoteMove({
        ...base,
        pending: true,
        fees: [{ amount: 1, payer: "destination" }],
      }).error,
    ).toBeTruthy();
    expect(moveBreakdown(posted(null, 2, 0))).toBeNull();
    const legs = splitLegsByDate(posted("2027-01-01", 2, 0));
    expect(legs).toHaveLength(2);
    expect(legs.map(moveBreakdown)).toEqual([null, null]);
  });
});

describe("Transfer correction confirmations", () => {
  const labels = { bank: "Bank", manual: "Cash" };
  it("warns about removing the credit of a manual transfer on both dates", () => {
    const movement = {
      ...posted("2027-01-01", 2, 0),
      externalRefs: [mirrorRef("manual", "move")],
    };
    for (const m of [movement, ...splitLegsByDate(movement)]) {
      const change = transferChange(m, labels);
      expect(change.label).toBe("Change to expense");
      expect(change.confirm).toContain(
        "Remove the credit to Cash and count the debit from Bank as spending",
      );
    }
  });
  it("keeps the original income when the debit was added later", () => {
    const change = transferChange(
      { ...posted(date, 0, 0), externalRefs: [mirrorRef("bank", "move")] },
      labels,
    );
    expect(change.label).toBe("Change to income");
    expect(change.confirm).toContain("Remove the debit from Bank");
  });
  it("distinguishes linked originals from pending transfers", () => {
    expect(transferChange(posted(date, 0, 0), labels).label).toBe(
      "Split into separate entries",
    );
    expect(transferChange(posted(null, 2, 0), labels).confirm).toContain(
      "Stop waiting for the credit to Cash",
    );
  });
});

describe("Inline transfer fees", () => {
  const manual = { ...base, automatic: false };
  const sentFee = { payer: "origin", amount: 1.25 } as const;
  const receivedFee = { payer: "destination", amount: 0.75 } as const;

  it("suggests only the amount not yet allocated to the other side", () => {
    expect(remainingMoveFee("100", "98", "USD", "USD", [])).toBe("2");
    expect(remainingMoveFee("100", "98", "USD", "USD", [sentFee])).toBe("0.75");
    expect(remainingMoveFee("100", "98", "USD", "USD", [receivedFee])).toBe(
      "1.25",
    );
    expect(
      remainingMoveFee("100", "98", "USD", "USD", [sentFee, receivedFee]),
    ).toBe("");
    expect(remainingMoveFee("12,90", "12,89", "USD", "USD", [])).toBe("0.01");
  });

  it("does not suggest an amount from different currencies, missing inputs or invalid direction", () => {
    expect(remainingMoveFee("100", "98", "USD", "EUR", [])).toBe("");
    expect(remainingMoveFee("100", "", "USD", "USD", [])).toBe("");
    expect(remainingMoveFee("100", "102", "USD", "USD", [])).toBe("");
  });

  it("computes the net when both fees are entered first", () => {
    const fees = [sentFee, receivedFee];
    expect(quoteMove({ ...manual, received: "", fees })).toMatchObject({
      credit: 98,
      total: 100,
      entries: fees,
      error: null,
    });
  });

  it("counts an explicitly allocated receiving fee only once", () => {
    const fees = [{ payer: "destination", amount: 2 }] as const;
    const quote = quoteMove({ ...manual, fees: [...fees] });
    expect(quote).toMatchObject({
      entries: fees,
      charges: { origin: 0, destination: 2 },
      credit: 98,
      error: null,
    });
    const movement = posted(date, 0, 2);
    expect(periodTotals([movement], "all", "USD", {}).expense).toBe(2);
    expect(moveBreakdown(movement)?.received.amount).toBe(98);
  });

  it("blocks save when the two typed amounts conflict with explicit fees", () => {
    for (const fees of [[], [sentFee], [receivedFee], [sentFee, sentFee]]) {
      expect(quoteMove({ ...manual, fees })).toMatchObject({
        error: expect.any(String),
        expectedFees: 2,
      });
    }
    expect(
      quoteMove({ ...manual, received: "100", fees: [sentFee] }).expectedFees,
    ).toBe(0);
    expect(
      quoteMove({ ...manual, received: "101", fees: [sentFee] }).error,
    ).toBeTruthy();
  });

  it("preserves each side's currency for FX, without inferring the rate as a fee", () => {
    const fees = [sentFee, { payer: "destination" as const, amount: 25000 }];
    expect(
      quoteMove({ ...manual, target: "VND", received: "2450000", fees }),
    ).toMatchObject({
      error: null,
      total: 100,
      credit: 2450000,
      charges: { origin: 1.25, destination: 25000 },
    });
  });

  it("reconciles fees at the storage precision", () => {
    expect(
      quoteMove({
        ...manual,
        sent: "1",
        received: "0.999997",
        currency: "USDT",
        target: "USDT",
        fees: [
          { ...sentFee, amount: 0.000001 },
          { ...receivedFee, amount: 0.000002 },
        ],
      }).error,
    ).toBeNull();
  });
});

it("shows the net credit and only counts fees on both sides as spending", () => {
  const transfer = posted(date, 1.25, 0.75);
  expect(moveBreakdown(transfer)?.received.amount).toBe(98);
  expect(periodTotals([transfer], "all", "USD", {}).expense).toBe(2);
});

import { describe, expect, it } from "vitest";

import { sentPreview, transferSideCurrencies } from "./transfer";

describe("transferSideCurrencies", () => {
  it("keeps the expense currency on the origin side", () => {
    expect(transferSideCurrencies("expense", "USDT", "VND")).toEqual({
      origin: "USDT",
      destination: "VND",
    });
  });

  it("puts the sent currency on the origin side of an income", () => {
    expect(transferSideCurrencies("income", "USDT", "USDC")).toEqual({
      origin: "USDC",
      destination: "USDT",
    });
  });
});

describe("sentPreview", () => {
  it("adds both fees to a same-currency income", () => {
    expect(
      sentPreview({
        amount: 100,
        currency: "USD",
        fees: { origin: 1, destination: 2 },
      }),
    ).toEqual({ credited: 103, currency: "USD", impliedRate: null });
  });

  it("shows the typed sent amount and its rate for a cross-currency income", () => {
    expect(
      sentPreview({
        amount: 98,
        currency: "USDT",
        fees: { origin: 1, destination: 2 },
        sent: { amount: 101, currency: "USDC" },
      }),
    ).toEqual({ credited: 101, currency: "USDC", impliedRate: 1 });
  });
});

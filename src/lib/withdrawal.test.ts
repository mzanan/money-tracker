import { describe, expect, it } from "vitest";

import { cashFromWithdrawalNote, withdrawalNote } from "@/lib/withdrawal";

describe("withdrawal notes", () => {
  it("reads the cash amount from the note suffix", () => {
    expect(cashFromWithdrawalNote("ATM withdrawal · ₫5,000,000 VND")).toEqual({
      amount: 5_000_000,
      currency: "VND",
    });
    expect(cashFromWithdrawalNote("Cambio · 24,052.36 ARS")).toEqual({
      amount: 24_052.36,
      currency: "ARS",
    });
  });

  it("ignores a trailing word and number that is not a currency", () => {
    expect(cashFromWithdrawalNote("Trip · NYC 2024")).toBeNull();
  });

  it("replaces the amount suffix instead of stacking a second one", () => {
    expect(withdrawalNote("ATM withdrawal · ₫50,000 VND", 60_000, "VND")).toBe(
      "ATM withdrawal · 60,000 VND",
    );
    expect(withdrawalNote("Cambio · 100.00 ARS", 120, "ARS")).toBe(
      "Cambio · 120.00 ARS",
    );
  });
});

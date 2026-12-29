import { describe, expect, it } from "vitest";

import { createNumberDisplay, numberFormatPreference } from "./numberFormat";
import { entryToast, exchangeText, heldHint } from "./transactionDisplay";
import { cashFromWithdrawalNote, withdrawalNote } from "./withdrawal";

describe("displaying amounts", () => {
  it.each([
    ["es-AR", "1.234,56"],
    ["en-US", "1,234.56"],
    ["fr-FR", "1\u202f234,56"],
    ["de-DE", "1.234,56"],
  ])("uses the browser format in %s", (language, example) => {
    const view = createNumberDisplay("auto", language);
    expect(view.example).toBe(example);
    expect(view.money(-1234.56, "USD")).toBe(`-${example} USD`);
  });

  it("overrides either browser choice and falls back for unknown preferences", () => {
    expect(numberFormatPreference("bad")).toBe("auto");
    expect(numberFormatPreference(null)).toBe("auto");
    expect(
      createNumberDisplay(numberFormatPreference("dot"), "es-AR").example,
    ).toBe("1,234.56");
    expect(
      createNumberDisplay(numberFormatPreference("comma"), "en-US").example,
    ).toBe("1.234,56");
  });

  it.each(["de-CH", "en-IN", "fr-FR", "en-US", "es-AR"])(
    "recognizes an unambiguous amount copied in %s",
    (language) => {
      const view = createNumberDisplay("auto", language);
      expect(view.normalizePaste(view.formatEdit("1234567.89")!)).toBe(
        "1234567.89",
      );
      expect(view.normalizePaste("1.234")).toBe("1.234");
      expect(view.normalizePaste("1,234")).toBe("1,234");
    },
  );

  const view = createNumberDisplay("comma", "en-US");
  it("localizes an exchange rate without losing significant zeros", () => {
    expect(view.display((0.905).toPrecision(6))).toBe("0,905000");
  });

  it("keeps currency precision, trailing zeros and large amounts", () => {
    expect(view.money(0, "USD")).toBe("0,00 USD");
    expect(view.money(12.9, "USD", { signed: true })).toBe("+12,90 USD");
    expect(view.money(50000, "VND")).toBe("50.000 VND");
    expect(view.money(1234.123456, "USDT", { precise: true })).toBe(
      "1.234,123456 USDT",
    );
    expect(view.display("9,007,199,254,740,993.001200")).toBe(
      "9.007.199.254.740.993,001200",
    );
    expect(view.display("1.2K USD")).toBe("1,2K USD");
    expect(view.display("••••")).toBe("••••");
  });

  it("formats both sides, fees and conversions without changing account labels", () => {
    const exchange = exchangeText({
      sent: { amount: -1250, currency: "USD" },
      received: { amount: 29000000, currency: "VND" },
    });
    expect(view.display(exchange)).toBe("1.250,00 USD → 29.000.000 VND");
    const toast = entryToast({
      amount: 1234.56,
      fee: 0.4,
      currency: "USD",
      kind: "expense",
    });
    expect(view.display(toast)).toBe("Expense · 1.234,56 USD · fee 0,40 USD");
    expect(view.display("1 USD = 24,120.5 VND")).toBe("1 USD = 24.120,5 VND");
    expect(view.display(heldHint(12.9, "USD", ["Savings 2.0"])!)).toBe(
      "12,90 USD on hold · Savings 2.0",
    );
    expect(createNumberDisplay("auto", "en-IN").display("1,234,567.00")).toBe(
      "12,34,567.00",
    );
  });

  it("leaves the amount in saved withdrawal notes readable", () => {
    const note = withdrawalNote("ATM", 1234.56, "USD");
    expect(view.money(1234.56, "USD")).toBe("1.234,56 USD");
    expect(note).toBe("ATM · 1,234.56 USD");
    expect(cashFromWithdrawalNote(note)).toEqual({
      amount: 1234.56,
      currency: "USD",
    });
  });
});

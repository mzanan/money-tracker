import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { HeroAmountField } from "./heroAmountField";

it("keeps the currency picker on the amount surface for labeled entries", () => {
  const html = renderToStaticMarkup(
    createElement(HeroAmountField, {
      id: "expense",
      label: "Amount spent",
      value: "25000",
      onChange: vi.fn(),
      currency: "VND",
      currencies: ["USD", "VND"],
      onCurrencyChange: vi.fn(),
    }),
  );

  expect(html).toMatch(/<div data-slot="entry-amount"[^>]*bg-entry-amount/);
  expect(html).toMatch(/<button[^>]*role="combobox"[^>]*aria-label="Currency"/);
  expect(html).toMatch(/<input[^>]*id="expense".*role="combobox"/);
  expect(html).toContain("[&amp;_svg]:text-current");
});

it.each(["Sent", "Received"])(
  "places the %s currency before the transfer amount",
  (side) => {
    const html = renderToStaticMarkup(
      createElement(HeroAmountField, {
        id: "amount",
        label: side,
        value: "123456.123456",
        onChange: vi.fn(),
        currency: "USDT",
        currencies: ["USD", "USDT"],
        currencyFirst: true,
        currencyLabel: `${side} currency`,
        onCurrencyChange: vi.fn(),
      }),
    );

    expect(html).toContain(`aria-label="${side} currency"`);
    expect(html).toMatch(/role="combobox".*<input[^>]*id="amount"/);
    expect(html).toContain('value="123,456.123456"');
  },
);

it("shows a single currency without offering an empty choice", () => {
  const html = renderToStaticMarkup(
    createElement(HeroAmountField, {
      id: "transfer",
      label: "Total debited",
      value: "95",
      onChange: vi.fn(),
      currency: "USD",
      currencies: ["USD"],
      currencyFirst: true,
      onCurrencyChange: vi.fn(),
    }),
  );

  expect(html).toContain('<label for="transfer"');
  expect(html).toContain("Total debited");
  expect(html).toMatch(/>USD<\/span>.*<input[^>]*id="transfer"/);
  expect(html).not.toContain('role="combobox"');
});

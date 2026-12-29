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
  expect(html).toContain("[&amp;_svg]:text-current");
});

it("shows a single currency without offering an empty choice", () => {
  const html = renderToStaticMarkup(
    createElement(HeroAmountField, {
      id: "transfer",
      label: "Total debited",
      value: "95",
      onChange: vi.fn(),
      currency: "USD",
      currencies: ["USD"],
      onCurrencyChange: vi.fn(),
    }),
  );

  expect(html).toContain('<label for="transfer"');
  expect(html).toContain("Total debited");
  expect(html).toContain(">USD</span>");
  expect(html).not.toContain('role="combobox"');
});

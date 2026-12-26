import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { MONTH_LABEL_SIZERS } from "@/lib/dates";
import { PeriodNav } from "./periodNav";

const { monthly } = vi.hoisted(() => ({ monthly: vi.fn() }));
vi.mock("@/hooks/useMonthly", () => ({ useMonthly: monthly }));

function render(pendingMonth: string | null) {
  monthly.mockReturnValue({ pendingMonth });
  return renderToStaticMarkup(
    createElement(PeriodNav, {
      label: "Dec 2026",
      prevLabel: "Previous month",
      nextLabel: "Next month",
      onShift: vi.fn(),
      canPrev: true,
      canNext: true,
      sizers: MONTH_LABEL_SIZERS,
    }),
  );
}

it("announces the requested month separately from the displayed period", () => {
  const pending = render("2027-01");
  expect(pending).toContain(">Dec 2026<");
  expect(pending).toMatch(/role="status".*Loading Jan 2027/);
  expect(render(null)).not.toContain("Loading");
});

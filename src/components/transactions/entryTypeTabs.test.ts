import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { withdrawalAvailableFor } from "@/lib/constants/sources";
import { availableEntryTypes } from "@/lib/entryTypes";

import { EntryTypeTabs } from "./entryTypeTabs";
import { useWithdrawalTab } from "./useWithdrawalTab";

function EntryTabs({ source }: { source: string }) {
  const tab = useWithdrawalTab(source, ["manual", "wise"], {
    entryType: "expense",
    entryTypes: availableEntryTypes(true, withdrawalAvailableFor(source)),
    setEntryType: vi.fn(),
  });
  return createElement(EntryTypeTabs, {
    value: "expense",
    options: tab.options,
    onChange: tab.select,
  });
}

it.each(["manual", "wise"])(
  "shows the same four labeled operations once for %s",
  (source) => {
    const html = renderToStaticMarkup(createElement(EntryTabs, { source }));
    const labels = [
      ...html.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g),
    ].map(([, content]) => content.replace(/<[^>]*>/g, ""));
    expect(labels).toEqual(["Expense", "Income", "Transfer", "Withdraw"]);
  },
);

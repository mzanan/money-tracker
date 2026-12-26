import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useHeldSources } from "@/hooks/useHeldAccounts";
import { useLedgerMovements } from "@/hooks/useLedgerMovements";
import { monthKey } from "@/lib/monthlyClient";
import { MonthlyView } from "./monthlyView";

vi.mock("@/components/providers/ledgerSession", () => ({
  useLedgerSession: () => "current",
}));
vi.mock("./dashboardSkeleton", () => ({ DashboardSkeleton: () => "loading" }));
vi.mock("./monthDashboard", () => ({
  MonthDashboard({ yearMonth }: { yearMonth: string }) {
    const label = useAccountLabels().bank;
    const currencies = useAccountCurrencies().bank;
    const held = useHeldSources().has("bank");
    const count = useLedgerMovements().length;
    return [yearMonth, label, currencies.join(","), held, count].join("|");
  },
}));

function renderMonth(
  initial: string,
  session = "current",
  withDecember = true,
) {
  const client = new QueryClient();
  const ledger = {
    today: "2026-12-26",
    newest: "2026-12",
    yearMonth: "2026-12",
    movements: [{}, {}],
    accountMetadata: {
      labels: { bank: "Deposit" },
      currencies: { bank: ["USD", "VND"] },
      held: { bank: { purpose: "deposit", expectedOn: null } },
    },
    ratesByDate: {},
  };
  if (withDecember)
    client.setQueryData(monthKey("current", "2026-12", true), ledger);
  client.setQueryData(monthKey("current", "2027-01", true), {
    ...ledger,
    yearMonth: "2027-01",
    movements: [],
  });
  const html = renderToStaticMarkup(
    createElement(
      QueryClientProvider,
      { client },
      createElement(MonthlyView, {
        session,
        initial,
        home: true,
        places: [],
        reminders: [],
        completedReminders: [],
      }),
    ),
  );
  client.clear();
  return html;
}

it("reads held status, labels and currencies from the same response as the balance", () => {
  expect(renderMonth("2026-12")).toBe("2026-12|Deposit|USD,VND|true|2");
});

it("keeps an earlier session from showing the current account", () => {
  expect(renderMonth("2026-12", "previous")).toBe("loading");
});

it("shows the right movements when the last future transaction is removed", () => {
  expect(renderMonth("2027-01")).toBe("2026-12|Deposit|USD,VND|true|2");
  expect(renderMonth("2027-01", "current", false)).toBe("loading");
});

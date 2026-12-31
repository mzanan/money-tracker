import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { jsx } from "react/jsx-runtime";
import { beforeEach, expect, it, vi } from "vitest";

import { HideAmountsProvider } from "@/hooks/useHideAmounts";
import { LedgerMovementsProvider } from "@/hooks/useLedgerMovements";
import { ALL_SOURCES } from "@/lib/constants/sources";
import { fromMinor } from "@/lib/ledger/amounts";
import { transferPosting } from "@/lib/ledger/builders";
import { splitLegsByDate } from "@/lib/ledger/movements";
import { emptyDraft } from "@/lib/ledger/posting";
import { scaleResolver } from "@/lib/ledger/scale";
import type { RecurringPayment } from "@/types/db";

import { CalendarPanel } from "./calendarPanel";
import { DrawerStepContext, type DrawerStep } from "./drawerStepContext";
import { HistoryResults } from "./historyResults";

const { month, history, click } = vi.hoisted(() => ({
  month: vi.fn(),
  history: vi.fn(),
  click: vi.fn(),
}));
vi.mock("@/hooks/useMonthly", () => ({ useCalendarMonth: month }));
vi.mock("@/components/reminders/reminderRow", () => ({
  ReminderRow: ({ reminder }: { reminder: RecurringPayment }) =>
    createElement("li", null, reminder.label),
}));
vi.mock("@/hooks/useHistoryPage", () => ({ useHistoryPage: history }));
vi.mock("@/lib/session", () => ({}));
vi.mock("@/hooks/useAccountLabels", () => ({ useAccountLabels: () => ({}) }));
vi.mock("@/hooks/useAccountCurrencies", () => ({
  useAccountCurrencies: () => ({}),
}));
vi.mock("@/hooks/useDayTotalsInAccount", () => ({
  useDayTotalsInAccount: () => ({ dayTotalsInAccount: false }),
}));
vi.mock("@/hooks/useSettings", () => ({
  useSettings: () => ({ base_currency: "USD", fixed_labels: [] }),
  useTimezone: () => "UTC",
  useToday: () => "2026-12-26",
}));
vi.mock("@/hooks/useServerAction", () => ({ useServerAction: () => ({}) }));
vi.mock("@/hooks/useSelection", () => ({
  useSelection: () => ({ selectedTxs: [] }),
}));
vi.mock("./useDayGroup", () => ({ useDayGroup: () => ({ open: true }) }));
vi.mock("@/lib/rowClick", () => ({ isRowOwnClick: () => true }));
vi.mock("@/components/ui/tappableRow", () => ({
  TappableRow: ({ as, onClick }: { as?: string; onClick: () => void }) => {
    if (as === "div") click.mockImplementation(onClick);
    return null;
  },
}));

const scaleOf = scaleResolver([]);
const sentOn = "2026-10-31";
const receivedOn = "2026-11-01";
const movements = splitLegsByDate({
  ...emptyDraft(sentOn),
  id: "split",
  transitDestination: null,
  leg: null,
  lines: transferPosting({
    origin: "wise",
    destination: "manual",
    sent: { amount: 100, currency: "USD" },
    received: { amount: 90, currency: "EUR" },
    originFee: 2,
    destinationFee: 1,
    sentOn,
    receivedOn,
    scaleOf,
  }).map(({ account, amount, ...line }, index) => ({
    ...line,
    ...account,
    id: String(index),
    accountId: account.key,
    amount: fromMinor(amount, scaleOf(account.currency)),
  })),
});

const push = vi.fn<(step: DrawerStep) => void>();

function renderInDecember(children: ReactNode, hide = false) {
  const step = createElement(
    DrawerStepContext.Provider,
    { value: { push, pop: vi.fn(), registerBack: vi.fn() } },
    children,
  );
  const home = jsx(LedgerMovementsProvider, { value: [], children: step });
  return renderToStaticMarkup(
    jsx(HideAmountsProvider, { initial: hide, children: home }),
  );
}

function calendar(
  selectedDay: string | null,
  yearMonth = "2026-11",
  reminders: RecurringPayment[] = [],
) {
  return createElement(CalendarPanel, {
    open: true,
    yearMonth,
    reminderDates: new Set([
      "2026-12-02",
      ...reminders.map((r) => r.next_due_on),
    ]),
    selectedDay,
    selectedSource: ALL_SOURCES,
    onSelectDay: vi.fn(),
    reminders,
    completedReminders: [],
    today: "2026-12-26",
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  month.mockReturnValue({
    movements,
    ratesByDate: {},
    adjacentActivityDates: ["2026-12-01"],
  });
});

function due(label: string, date: string) {
  return {
    id: label,
    label,
    next_due_on: date,
    scheduled_day: null,
    user_id: "user",
    active: true,
    frequency: "MONTHLY" as const,
    interval_months: null,
    installments_paid: 0,
    installments_total: null,
    last_paid_on: null,
    currency: "USD",
    amount: 42,
    source: "wise",
    note: null,
    created_at: date,
    updated_at: date,
  };
}

it.each([
  ["2026-12", "2026-11-30", "November"],
  ["2026-12", "2026-12-30", "December"],
  ["2026-12", "2027-01-01", "January"],
  ["2027-01", "2026-12-31", "Year end"],
  ["2027-02", "2027-02-01", "February"],
])("keeps the %s grid and shows the bills for %s once", (grid, day, label) => {
  const bills = [
    due(label + " A", day),
    due(label + " B", day),
    due("Other", grid + "-10"),
  ];
  const html = renderInDecember(calendar(day, grid, bills));
  const [detail, list] = html.split("Due · ");
  expect(detail).toContain(label + " A");
  expect(detail).toContain(label + " B");
  expect(detail).not.toContain("Other");
  expect(detail).not.toContain("No transactions");
  expect(list).toContain("Other");
  expect(list).not.toContain(label + " A");
});

it("shows the selected date and reminders while the movement request is pending", () => {
  month
    .mockReturnValueOnce({ movements: [], ratesByDate: {} })
    .mockReturnValueOnce(undefined);
  const html = renderInDecember(
    calendar("2027-01-01", "2026-12", [due("Rent", "2027-01-01")]),
  );
  expect(html).toContain("Jan 1, 2027");
  expect(html).toContain("Rent");
  expect(html).toContain("Loading movements");
  expect(html).not.toContain("No transactions");
});

it("keeps empty day and empty month feedback distinct", () => {
  const html = renderInDecember(calendar("2026-11-03"));
  expect(html).toContain("No transactions on this day.");
  expect(html).toContain("Nothing due this month.");
});

it("marks December 1 on the November grid without loading December", () => {
  const html = renderInDecember(calendar(null));
  const cells = [
    ...html.matchAll(/<td[^>]*data-day="([^"]+)"[^>]*>.*?<\/td>/g),
  ];
  const marked = cells.filter(([cell]) =>
    cell.includes("bg-muted-foreground size-1"),
  );
  expect(marked.map(([, date]) => date)).toEqual([receivedOn, "2026-12-01"]);
  expect(cells.find(([, date]) => date === "2026-12-02")?.[0]).toContain(
    "bg-warning size-1",
  );
  expect(month).not.toHaveBeenCalledWith("2026-12", true);
});

it.each(["calendar", "history"])(
  "shows both sides of an older receipt opened from %s",
  (panel) => {
    history.mockReturnValue({
      movements,
      matches: [movements[1]],
      ratesByDate: {},
    });
    renderInDecember(
      panel === "calendar"
        ? calendar(receivedOn)
        : createElement(HistoryResults, {
            filter: { source: "manual", flow: "all" },
          }),
    );
    click({});
    expect(push).toHaveBeenCalledOnce();
    const step = push.mock.calls[0][0].content;
    const html = renderInDecember(step);
    expect(html).toContain("Sent from Wise");
    expect(html).toContain("Cash received");
    expect(html).toContain("Oct 31, 2026");
    expect(html).toContain("Nov 1, 2026");
    expect(html).toContain("102.00");
    expect(html).toContain("89.00");
    expect(renderInDecember(step, true)).not.toContain("102.00");
  },
);

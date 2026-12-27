import { useEffect } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { DashboardPanel } from "@/components/transactions/dashboardPanel";
import { useDrawerStep } from "@/components/transactions/drawerStepContext";
import { DrawerCloseButton } from "@/components/ui/drawer";
import { Heading } from "@/components/ui/heading";
import { TextAction } from "@/components/ui/textAction";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useMoney } from "@/hooks/useMoney";
import { dashboardLabel } from "@/lib/ledger/dashboard";
import { formatDateShort, formatDayShort } from "@/lib/dates";
import {
  expenseName,
  type expenseBreakdown,
} from "@/lib/ledger/expenseBreakdown";
import { cn } from "@/lib/utils";

import { SummaryRow } from "./summaryRow";
import { useExpenseDetail } from "./useExpenseDetail";

const colors = [
  "bg-primary",
  "bg-teal-500",
  "bg-amber-500",
  "bg-sky-500",
  "bg-rose-500",
];

function GroupNavigation({
  back,
  onClick,
}: {
  back: boolean;
  onClick: () => void;
}) {
  const step = useDrawerStep();
  useEffect(() => {
    if (back)
      return step?.registerBack(() => {
        onClick();
        return true;
      });
  }, [back, onClick, step]);
  return (
    <TextAction autoFocus onClick={onClick} className="text-primary w-fit">
      {back && <ChevronLeftIcon aria-hidden className="size-4" />}
      {back ? "Back" : "View all groups"}
    </TextAction>
  );
}

export function ExpenseSummary({
  breakdown,
}: {
  breakdown: ReturnType<typeof expenseBreakdown>;
}) {
  const { groups, proportional: showColors, total } = breakdown;
  const {
    selected,
    open,
    panel,
    setPanel,
    dismiss,
    showGroups,
    restoreFocus,
    highlighted,
    toggleHighlight,
  } = useExpenseDetail();
  const money = useMoney();
  const { hideAmounts } = useHideAmounts();
  const display = (value: string) => dashboardLabel(value, hideAmounts);
  const detail = groups.find((group) => group.label === selected);
  const limit = colors.length;
  const more = groups.length > limit;
  const rest = groups.slice(limit).reduce((sum, g) => sum + g.amount, 0);

  const purchases = detail && (
    <div className="grid min-w-0 gap-2 wrap-anywhere">
      <GroupNavigation back={!!panel} onClick={showGroups} />
      <Heading className="text-lg" aria-live="polite">
        {display(expenseName(detail.label))} · {money(detail.amount)}
      </Heading>
      <ul className="divide-border max-h-80 divide-y overflow-auto">
        {detail.items.map((item) => (
          <li
            key={item.id}
            className="even:bg-foreground/[0.035] rounded-lg px-2 py-3"
          >
            <SummaryRow
              label={
                item.note === detail.label
                  ? formatDateShort(item.date)
                  : `${display(item.note || "No description")} · ${formatDateShort(item.date)}`
              }
              value={money(item.amount)}
            />
          </li>
        ))}
      </ul>
    </div>
  );

  const active =
    showColors && groups.some((group) => group.label === highlighted);
  function makeRow(group: (typeof groups)[number], index: number) {
    return {
      group,
      name: display(expenseName(group.label)),
      color: colors[index] ?? "bg-muted-foreground/50",
      dimmed: active && highlighted !== group.label,
      toggle: {
        "aria-pressed": highlighted === group.label,
        onClick: () => toggleHighlight(group.label),
      },
    };
  }
  const rows = groups.slice(0, limit).map(makeRow);

  return (
    <div className="grid min-w-0 gap-3">
      <SummaryRow label="Where it went" value={money(total)} />
      {showColors && (
        <div
          role="group"
          aria-label="Highlight spending"
          className="-my-3 flex gap-0.5"
        >
          {rows.map(({ group, name, color, dimmed, toggle }) => (
            <button
              key={group.label ?? ""}
              type="button"
              aria-label={name}
              {...toggle}
              className="group focus-visible:outline-ring flex h-9 min-w-0 cursor-pointer items-center rounded-sm focus-visible:outline-2"
              style={{ flexGrow: group.amount / total }}
            >
              <span
                className={cn(
                  "h-3 w-full group-first:rounded-l-full group-last:rounded-r-full motion-safe:transition-opacity",
                  color,
                  dimmed && "opacity-25",
                )}
              />
            </button>
          ))}
          {more && (
            <button
              type="button"
              aria-label="View remaining expenses"
              aria-haspopup="dialog"
              aria-expanded={panel === "rest"}
              onClick={() => setPanel("rest")}
              className="group flex h-9 min-w-0 cursor-pointer items-center"
              style={{ flexGrow: rest / total }}
            >
              <span
                className={cn(
                  "bg-muted-foreground/50 h-3 w-full rounded-r-full",
                  active && "opacity-25",
                )}
              />
            </button>
          )}
        </div>
      )}
      {renderList(rows, false)}
      {more && (
        <TextAction
          className="text-primary justify-center py-1"
          aria-haspopup="dialog"
          onClick={() => setPanel("all")}
        >
          View all {groups.length} groups
        </TextAction>
      )}
      <DashboardPanel
        title={
          panel === "rest"
            ? "Other expenses"
            : panel === "all"
              ? "All spending"
              : "Expense details"
        }
        open={panel !== null || !!detail}
        onClose={dismiss}
      >
        <DrawerCloseButton className="inline-flex" />
        {purchases ||
          (panel &&
            renderList(
              (panel === "rest" ? groups.slice(limit) : groups).map(makeRow),
              true,
            ))}
      </DashboardPanel>
    </div>
  );

  function renderList(list: ReturnType<typeof makeRow>[], inPanel: boolean) {
    return (
      <div className="grid min-w-0 wrap-anywhere">
        {list.map(({ group, name, color, dimmed, toggle }) => (
          <div
            key={group.label ?? ""}
            className={cn(
              "even:bg-foreground/[0.035] flex min-w-0 items-center rounded-lg px-2 motion-safe:transition-opacity",
              !inPanel && dimmed && "opacity-35 has-focus-visible:opacity-100",
            )}
          >
            {showColors && !inPanel && (
              <button
                type="button"
                aria-label={`Highlight ${name}`}
                {...toggle}
                className="group focus-visible:outline-ring grid h-9 w-6 shrink-0 cursor-pointer place-items-center rounded-full focus-visible:outline-2"
              >
                <span
                  className={cn(
                    "group-aria-pressed:ring-foreground/40 group-aria-pressed:ring-offset-background size-2.5 rounded-full group-aria-pressed:ring-2 group-aria-pressed:ring-offset-2",
                    color,
                  )}
                />
              </button>
            )}
            <button
              type="button"
              ref={(button) => {
                if (inPanel === !!panel) restoreFocus(group.label, button);
              }}
              aria-haspopup={inPanel ? undefined : "dialog"}
              onClick={() => open(group.label)}
              className={cn(
                "hover:text-primary focus-visible:outline-ring flex min-h-14 min-w-0 flex-1 items-center gap-2 py-2 text-left text-sm focus-visible:outline-2",
                !inPanel &&
                  "lg:[@media(max-height:54rem)]:min-h-12 lg:[@media(max-height:54rem)]:py-1.5",
              )}
            >
              <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="min-w-0 flex-1 basis-1/3 font-medium">
                  <span
                    className={inPanel ? "line-clamp-2" : "block truncate"}
                    title={name}
                  >
                    {name}
                  </span>
                  <span className="text-muted-foreground block text-xs font-normal">
                    {showColors &&
                      (Math.round((100 * group.amount) / total) || "<1") +
                        "% · "}
                    {group.items.length === 1
                      ? formatDayShort(group.items[0].date)
                      : `${group.items.length} expenses`}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">
                  {money(group.amount)}
                </span>
              </span>
              <ChevronRightIcon
                aria-hidden
                className="text-muted-foreground size-4 shrink-0"
              />
            </button>
          </div>
        ))}
      </div>
    );
  }
}

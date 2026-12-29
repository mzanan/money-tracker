import { useState } from "react";
import { ChevronRightIcon } from "lucide-react";
import { DashboardPanel } from "@/components/transactions/dashboardPanel";
import { useDrawerStep } from "@/components/transactions/drawerStepContext";
import { DrawerCloseButton } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { TextAction } from "@/components/ui/textAction";
import { useMoney } from "@/hooks/useMoney";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { resolveSourceLabel } from "@/lib/constants/sources";
import type { DashboardFund } from "@/lib/ledger/emergencyFund";
import { SummaryRow } from "./summaryRow";
import { FundForm } from "./fundForm";

export function FundOverview({
  fund,
  sources,
}: {
  fund: DashboardFund | null;
  sources: string[];
}) {
  const [open, setOpen] = useState(false);
  const { hideAmounts } = useHideAmounts();
  const money = useMoney();
  if (!fund)
    return (
      <p role="alert" className="text-muted-foreground text-sm">
        Emergency fund unavailable. Reload to try again.
      </p>
    );
  const { coverageMonths: months, funded, currency } = fund;
  const coverage =
    months === null
      ? "Coverage unknown"
      : months === 0
        ? "0 months covered"
        : months < 0.1
          ? "Less than 0.1 months covered"
          : `${Math.floor(months * 10) / 10} months covered`;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="border-border hover:text-primary flex items-center gap-2 border-t pt-4 text-left text-sm wrap-anywhere"
        onClick={() => setOpen(true)}
      >
        <span className="min-w-0 flex-1 font-semibold">
          Emergency fund
          <span className="text-muted-foreground mt-1 block text-xs font-normal">
            {!fund.accounts.length
              ? "Set money aside for emergencies"
              : hideAmounts
                ? "Reserved"
                : coverage}
          </span>
        </span>
        <span className="font-semibold tabular-nums">
          {!fund.accounts.length
            ? "Set up"
            : funded === null
              ? "Unknown"
              : money(funded, { currency })}
        </span>
        <ChevronRightIcon
          className="text-muted-foreground size-4"
          aria-hidden
        />
      </button>
      <DashboardPanel
        title="Emergency fund"
        stable
        open={open}
        onClose={() => setOpen(false)}
      >
        <DrawerCloseButton className="inline-flex" />
        <FundDetails fund={fund} sources={sources} />
      </DashboardPanel>
    </>
  );
}

function FundDetails({
  fund,
  sources,
}: {
  fund: DashboardFund;
  sources: string[];
}) {
  const step = useDrawerStep();
  const labels = useAccountLabels();
  const money = useMoney();
  const { monthly, manual, currency, estimatedMonthly } = fund;
  function edit(
    kind: "monthly" | "reserve",
    account?: DashboardFund["accounts"][number],
  ) {
    step?.push({
      key: kind,
      content: (
        <FundForm kind={kind} fund={fund} sources={sources} account={account} />
      ),
    });
  }
  return (
    <>
      <p className="text-muted-foreground text-sm">
        Reserved money stays in your accounts and is excluded from your
        available balance.
      </p>
      {fund.accounts.map((a) => {
        const amount = (v: number) =>
          money(v, { currency: a.currency, precise: true });
        return (
          <button
            key={a.source + ":" + a.currency}
            className="border-border grid gap-1 border-b pb-3 text-left"
            onClick={() => edit("reserve", a)}
          >
            <SummaryRow
              label={resolveSourceLabel(a.source, labels)}
              value={a.funded === null ? "Unknown" : amount(a.funded)}
            />
            <span className="text-muted-foreground text-xs">
              Target · {amount(a.target)}{" "}
              {a.shortfall === null
                ? "· Balance unknown"
                : a.shortfall > 0
                  ? "· Short by " + amount(a.shortfall)
                  : ""}
            </span>
            <span className="text-primary text-sm">Edit reserve</span>
          </button>
        );
      })}
      <Button size="xl" onClick={() => edit("reserve")}>
        Set reserve
      </Button>
      <div className="grid gap-2">
        <SummaryRow
          label="Monthly spending"
          value={monthly === null ? "Unknown" : money(monthly, { currency })}
        />
        <p className="text-muted-foreground text-xs">
          {manual
            ? estimatedMonthly === null
              ? "Your estimate · Three-month average unavailable"
              : `Your estimate · Three-month average: ${money(estimatedMonthly, { currency })}`
            : estimatedMonthly === null
              ? "Add an estimate until you have three complete months of spending."
              : "Average of the last three complete months"}
        </p>
        <TextAction className="text-primary" onClick={() => edit("monthly")}>
          {manual ? "Edit estimate" : "Set estimate"}
        </TextAction>
      </div>
    </>
  );
}

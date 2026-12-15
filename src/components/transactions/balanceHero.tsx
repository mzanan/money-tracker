"use client";

import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react";

import { RateEstimate } from "@/components/ui/rateEstimate";
import { Surface } from "@/components/ui/surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import {
  DAY_LABEL_SIZERS,
  formatYearMonthShort,
  MONTH_LABEL_SIZERS,
} from "@/lib/dates";

import type { MovementScope } from "@/lib/ledger/scope";
import type { Movement } from "@/types/ledger";

import { BalanceHeroHeader } from "./balanceHeroHeader";
import { BalanceHint } from "./balanceHint";
import { BalanceLine } from "./balanceLine";
import { DaySpendView } from "./daySpendView";
import { MiniStat } from "./miniStat";
import { MiniStatGroup } from "./miniStatGroup";
import { OnHoldDrawer } from "./onHoldDrawer";
import { PeriodNav } from "./periodNav";
import { TodayButton } from "./todayButton";
import { useBalanceHero } from "./useBalanceHero";

import type { useDaySpend } from "./useDaySpend";

export type KindFilter = "all" | "income" | "expense";
export type HeroView = "monthly" | "daily";

interface Props {
  yearMonth: string;
  movements: Movement[];
  lifetimeMovements: Movement[];
  pendingMovements: Movement[];
  scope: MovementScope;
  selectedKind: KindFilter;
  onKindChange: (next: KindFilter) => void;
  hasOlder: boolean;
  hasNewer: boolean;
  onShiftMonth: (delta: number) => void;
  onCurrentMonth?: () => void;
  onToday?: () => void;
  view: HeroView;
  onViewChange: (next: HeroView) => void;
  daySpend: ReturnType<typeof useDaySpend>;
}

export function BalanceHero({
  yearMonth,
  movements,
  lifetimeMovements,
  pendingMovements,
  scope,
  selectedKind,
  onKindChange,
  hasOlder,
  hasNewer,
  onShiftMonth,
  onCurrentMonth,
  onToday,
  view,
  onViewChange,
  daySpend,
}: Props) {
  const { mask } = useHideAmounts();
  const {
    incomeStat,
    expenseStat,
    pendingText,
    heldText,
    heldRows,
    heldOpen,
    setHeldOpen,
    incomeInBase,
    expenseInBase,
    netInBase,
    monthPositive,
    monthSigned,
  } = useBalanceHero({
    yearMonth,
    movements,
    lifetimeMovements,
    pendingMovements,
    scope,
  });

  function toggle(kind: "income" | "expense") {
    onKindChange(selectedKind === kind ? "all" : kind);
  }

  return (
    <Surface padding="hero">
      <Tabs value={view} onValueChange={(v) => onViewChange(v as HeroView)}>
        <BalanceHeroHeader
          tabs={
            <TabsList className="@hero-nav:w-fit w-full">
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
              <TabsTrigger value="daily">Daily</TabsTrigger>
            </TabsList>
          }
          today={
            view === "monthly"
              ? onCurrentMonth && (
                  <TodayButton
                    day={daySpend.todayDay}
                    label="Back to this month"
                    onClick={onCurrentMonth}
                  />
                )
              : onToday && (
                  <TodayButton
                    day={daySpend.todayDay}
                    label="Back to today"
                    onClick={onToday}
                  />
                )
          }
          nav={
            view === "monthly" ? (
              <PeriodNav
                label={formatYearMonthShort(yearMonth)}
                canPrev={hasOlder}
                canNext={hasNewer}
                onShift={onShiftMonth}
                prevLabel="Previous month"
                nextLabel="Next month"
                sizers={MONTH_LABEL_SIZERS}
              />
            ) : (
              <PeriodNav
                label={daySpend.dayLabel}
                canPrev={daySpend.canPrev}
                canNext={daySpend.canNext}
                onShift={daySpend.shift}
                prevLabel="Previous day"
                nextLabel="Next day"
                sizers={DAY_LABEL_SIZERS}
              />
            )
          }
        />

        <TabsContent value="monthly">
          <MiniStatGroup>
            <MiniStat
              label="In"
              value={mask(incomeStat.compact)}
              hint={
                incomeInBase && (
                  <RateEstimate value={mask(incomeInBase)} showRate={false} />
                )
              }
              icon={<ArrowDownRightIcon className="size-4" />}
              tone="income"
              active={selectedKind === "income"}
              dimmed={selectedKind === "expense"}
              onClick={() => toggle("income")}
            />
            <MiniStat
              label="Out"
              value={mask(expenseStat.compact)}
              hint={
                expenseInBase && (
                  <RateEstimate value={mask(expenseInBase)} showRate={false} />
                )
              }
              icon={<ArrowUpRightIcon className="size-4" />}
              tone="expense"
              active={selectedKind === "expense"}
              dimmed={selectedKind === "income"}
              onClick={() => toggle("expense")}
            />
          </MiniStatGroup>

          <div className="border-border mt-3 border-t pt-3">
            <BalanceLine
              label={onCurrentMonth ? "Net" : "Net this month"}
              value={mask(monthSigned)}
              positive={monthPositive}
              hint={
                netInBase && (
                  <RateEstimate
                    value={mask(netInBase)}
                    showRate={false}
                    variant="hint"
                  />
                )
              }
            />
            {(pendingText || heldText) && (
              <div className="flex flex-col items-start">
                {pendingText && <BalanceHint text={mask(pendingText)} />}
                {heldText && (
                  <BalanceHint
                    text={mask(heldText)}
                    onClick={() => setHeldOpen(true)}
                  />
                )}
              </div>
            )}
          </div>
          <OnHoldDrawer
            rows={heldRows}
            movements={lifetimeMovements}
            mask={mask}
            open={heldOpen}
            onOpenChange={setHeldOpen}
          />
        </TabsContent>

        <TabsContent value="daily">
          <DaySpendView daySpend={daySpend} />
        </TabsContent>
      </Tabs>
    </Surface>
  );
}

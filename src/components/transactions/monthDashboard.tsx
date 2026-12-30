"use client";

import type { Location, RecurringPayment } from "@/types/db";
import type { Movement } from "@/types/ledger";

import { useMonthly } from "@/hooks/useMonthly";
import { UpcomingBanner } from "@/components/reminders/upcomingBanner";
import { Heading } from "@/components/ui/heading";
import {
  HOME_COLUMNS,
  HOME_LIST_BODY,
  HOME_LIST_COLUMN,
  HOME_LIST_HEADER,
  HOME_SIDE,
} from "@/lib/constants/accountCards";
import { cn } from "@/lib/utils";

import { AccountCards } from "./accountCards";
import { AddEntryFab } from "./addEntryFab";
import { AddEntryPanel } from "./addEntryPanel";
import { BalanceHero } from "./balanceHero";
import { BudgetPanel } from "./budgetPanel";
import { CalendarPanel } from "./calendarPanel";
import { DashboardPanel } from "./dashboardPanel";
import { DashboardToolbar } from "./dashboardToolbar";
import { FiltersPanel } from "./filtersPanel";
import { MonthView } from "./monthView";
import { TransitBanner } from "./transitBanner";
import { TransitPanel } from "./transitPanel";
import { useDayTotalsCurrency } from "./useDayTotalsCurrency";
import { useMonthDashboard } from "./useMonthDashboard";

interface Props {
  yearMonth: string;
  movements: Movement[];
  sources: string[];
  csvSources: string[];
  withdrawalSources: string[];
  places: Location[];
  reminders?: RecurringPayment[];
  completedReminders?: RecurringPayment[];
  today: string;
  recentTags?: string[] | null;
}

export function MonthDashboard({
  yearMonth,
  movements,
  sources,
  csvSources,
  places,
  reminders = [],
  completedReminders = [],
  today,
  recentTags = null,
}: Props) {
  const {
    baseCurrency,
    visibleYearMonth,
    hasOlder,
    hasNewer,
    shiftMonth,
    onCurrentMonth,
    onToday,
    c,
    view,
    setView,
    daySpend,
    isDaily,
    filterChoices,
    activeFilters,
    feedMovements,
    feedMovedOut,
    panelMounted,
    drawerOpen,
    shownPanel,
    inTransit,
    panelTitle,
    addSources,
    transferTargets,
    addType,
    addSource,
    openAdd,
    quickActionsRef,
    quickActionsVisible,
    importSources,
    listTitle,
  } = useMonthDashboard({
    yearMonth,
    movements,
    places,
    reminders,
    today,
    sources,
  });
  const { ledger } = useMonthly();
  const empty =
    !ledger.oldest &&
    !reminders.length &&
    !completedReminders.length &&
    visibleYearMonth === today.slice(0, 7);
  const dayTotalsCurrency = useDayTotalsCurrency(
    c.selectedSource,
    feedMovements,
  );

  return (
    <div className="mx-auto w-full max-w-xl pb-20 lg:max-w-none lg:pb-0">
      <div className={empty ? "mx-auto max-w-xl" : HOME_COLUMNS}>
        <aside
          className={cn(
            HOME_SIDE,
            "grid min-w-0 scrollbar-none gap-3 *:min-w-0 lg:sticky lg:top-10 lg:max-h-[calc(100svh-5rem)] lg:overflow-y-auto",
          )}
        >
          <AccountCards
            sources={sources}
            csvSources={csvSources}
            addSources={addSources}
            transferTargets={transferTargets}
            selected={c.selectedSource}
            onChange={c.setSelectedSource}
            onAdd={openAdd}
            actionsRef={quickActionsRef}
            importSources={importSources}
          />
          {!empty && (
            <details
              open={isDaily || c.selectedKind !== "all" || !!onCurrentMonth}
              className="min-w-0"
            >
              <summary className="text-muted-foreground hover:text-foreground cursor-pointer py-2 text-sm font-medium">
                Monthly & daily summary
              </summary>
              <BalanceHero
                yearMonth={visibleYearMonth}
                movements={c.sourceFilteredMonth}
                lifetimeMovements={c.sourceFilteredLifetime}
                pendingMovements={inTransit}
                scope={c.selectedSource}
                selectedKind={c.selectedKind}
                onKindChange={c.setSelectedKind}
                hasOlder={hasOlder}
                hasNewer={hasNewer}
                onShiftMonth={shiftMonth}
                onCurrentMonth={onCurrentMonth}
                onToday={onToday}
                view={view}
                onViewChange={setView}
                daySpend={daySpend}
              />
            </details>
          )}
          <UpcomingBanner
            reminders={reminders}
            today={today}
            onOpen={() => c.openPanel("calendar")}
          />
          <TransitBanner
            movements={inTransit}
            onOpen={() => c.openPanel("transit")}
          />
        </aside>
        <section className={cn(HOME_LIST_COLUMN, empty && "hidden")}>
          <div className={HOME_LIST_HEADER}>
            <div className="flex items-center justify-between gap-3">
              <Heading size="group" className="min-w-0 truncate">
                {listTitle}
              </Heading>
              <DashboardToolbar
                panel={c.panel}
                onToggle={c.togglePanel}
                activeFilters={activeFilters}
              />
            </div>
          </div>
          <div className={HOME_LIST_BODY}>
            <MonthView
              reorderable
              movements={feedMovements}
              dayTotalsCurrency={dayTotalsCurrency}
              movedOut={feedMovedOut}
              scope={c.selectedSource}
              emptyLabel={
                activeFilters > 0
                  ? "No transactions match these filters."
                  : isDaily
                    ? "No transactions this day."
                    : "No transactions this month."
              }
            />
          </div>
        </section>
      </div>

      {panelMounted && (
        <DashboardPanel
          title={
            shownPanel === "add" && addType === "transfer"
              ? "Transfer"
              : shownPanel === "add" && addType === "withdrawal"
                ? "Withdraw cash"
                : panelTitle
          }
          open={drawerOpen}
          onClose={c.closePanel}
          panelKey={shownPanel}
        >
          {shownPanel === "filters" ? (
            <FiltersPanel
              baseCurrency={baseCurrency}
              minInput={c.minInput}
              setMinInput={c.setMinInput}
              maxInput={c.maxInput}
              setMaxInput={c.setMaxInput}
              scope={c.scope}
              setScope={c.setScope}
              onClear={() => {
                c.setMinInput("");
                c.setMaxInput("");
                c.setSelectedTag(null);
                c.setSelectedPlace(null);
              }}
              tagOptions={filterChoices.tags}
              selectedTag={c.selectedTag}
              onSelectTag={c.setSelectedTag}
              placeOptions={filterChoices.places}
              selectedPlace={c.selectedPlace}
              onSelectPlace={c.setSelectedPlace}
              amountActive={c.amountActive}
              historyFilter={c.historyFilter}
              results={c.filterResults}
              movementScope={c.selectedSource}
            />
          ) : shownPanel === "calendar" ? (
            <CalendarPanel
              open={drawerOpen}
              yearMonth={visibleYearMonth}
              selectedSource={c.selectedSource}
              reminderDates={c.reminderDates}
              selectedDay={c.selectedDay}
              onSelectDay={c.setSelectedDay}
              reminders={reminders}
              completedReminders={completedReminders}
              today={c.today}
            />
          ) : shownPanel === "transit" ? (
            <TransitPanel movements={inTransit} />
          ) : shownPanel === "add" ? (
            <AddEntryPanel
              key={addType}
              initialEntryType={addType}
              importSources={importSources}
              addSources={addSources}
              transferTargets={transferTargets}
              selectedSource={addSource}
              recentTags={recentTags ?? []}
              onAdded={c.closePanel}
            />
          ) : (
            <BudgetPanel />
          )}
        </DashboardPanel>
      )}

      {addSources.length > 0 && (
        <AddEntryFab
          hidden={quickActionsVisible}
          onClick={() => openAdd("expense")}
        />
      )}
    </div>
  );
}

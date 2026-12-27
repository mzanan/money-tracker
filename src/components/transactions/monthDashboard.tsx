"use client";

import type { Location, RecurringPayment } from "@/types/db";
import type { Movement } from "@/types/ledger";

import { OnboardingForm } from "@/components/onboarding/onboardingForm";
import { FirstPurchaseGuide } from "@/components/onboarding/firstPurchaseGuide";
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
import { QuickActions } from "./quickActions";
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
  withdrawalSources,
  places,
  reminders = [],
  completedReminders = [],
  today,
  recentTags = null,
}: Props) {
  const {
    firstPurchaseGuide,
    showChange,
    welcomeSource,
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
    addType,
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
  const dayTotalsCurrency = useDayTotalsCurrency(
    c.selectedSource,
    feedMovements,
  );

  if (welcomeSource) {
    return (
      <OnboardingForm sources={addSources} initialSource={welcomeSource} />
    );
  }

  return (
    <div className="mx-auto w-full max-w-xl pb-20 lg:max-w-none lg:pb-0">
      <AccountCards
        balanceLabel={showChange ? "Change since you started" : undefined}
        sources={sources}
        csvSources={csvSources}
        withdrawalSources={withdrawalSources}
        selected={c.selectedSource}
        onChange={c.setSelectedSource}
      />
      <div className={cn(HOME_COLUMNS, "mt-3 lg:mt-8")}>
        <aside
          className={cn(
            HOME_SIDE,
            "grid min-w-0 scrollbar-none gap-5 *:min-w-0",
            !firstPurchaseGuide &&
              "lg:sticky lg:top-10 lg:max-h-[calc(100svh-5rem)] lg:overflow-y-auto",
          )}
        >
          {firstPurchaseGuide && (
            <FirstPurchaseGuide
              key={firstPurchaseGuide.id}
              {...firstPurchaseGuide}
            />
          )}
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
          <QuickActions
            ref={quickActionsRef}
            canAdd={addSources.length > 0}
            onAdd={openAdd}
            importSources={importSources}
            className={firstPurchaseGuide ? "-order-1" : "max-lg:-order-1"}
          />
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
        <section
          className={cn(
            HOME_LIST_COLUMN,
            "min-h-[calc(100svh-var(--spacing-header))]",
          )}
        >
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
          title={panelTitle}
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
              addSources={addSources}
              selectedSource={c.selectedSource}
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

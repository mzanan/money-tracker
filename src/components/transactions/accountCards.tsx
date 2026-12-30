"use client";
import { useState, type Ref } from "react";
import { useDeferredMenuAction } from "@/hooks/useDeferredMenuAction";
import { DrawerCloseButton } from "@/components/ui/drawer";
import { DashboardPanel } from "./dashboardPanel";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CashActionDrawer } from "@/components/cash/cashActionDrawer";
import { useCashActionDrawer } from "@/components/cash/useCashActionDrawer";
import { OpeningBalanceDialog } from "@/components/settings/openingBalanceDialog";
import {
  ALL_SOURCES,
  MANUAL_SOURCE,
  cashWithdrawalSources,
} from "@/lib/constants/sources";
import type { EntryType } from "@/lib/entryTypes";
import { AccountCard } from "./accountCard";
import { AddAccountCard } from "./addAccountCard";
import { AmountsToggle } from "./amountsToggle";
import { SourceTabMenu } from "./sourceTabMenu";
import { QuickActions } from "./quickActions";
import { ImportFromImage } from "./importFromImage";
import { useAccountCards } from "./useAccountCards";

interface Props {
  sources: string[];
  csvSources: string[];
  selected: string;
  onChange: (source: string) => void;
  addSources: string[];
  transferTargets: string[];
  onAdd: (type: EntryType, source?: string) => void;
  actionsRef: Ref<HTMLDivElement>;
  importSources: string[];
}
export function AccountCards(props: Props) {
  const {
    onChange,
    selected,
    addSources,
    transferTargets,
    onAdd,
    actionsRef,
    importSources,
    csvSources,
  } = props;
  const {
    cards,
    cashOnly,
    fresh,
    opening,
    setOpening,
    openings,
    labelOf,
    accountCurrencies,
    title,
    amount,
    note,
  } = useAccountCards(props);
  const cash = useCashActionDrawer();
  const banks = cashWithdrawalSources(addSources);
  const [accountSource, setAccountSource] = useState<string | null>(null);
  const active = cards.find((c) => c.source === accountSource);
  const afterClose = useDeferredMenuAction();
  function leaveAccount(action: () => void) {
    setAccountSource(null);
    afterClose(action);
  }
  const add = (
    <div ref={actionsRef}>
      {addSources.length ? (
        <Button
          size="xl"
          className="h-12 w-full rounded-[var(--radius)] font-semibold"
          onClick={() => onAdd("expense")}
        >
          <PlusIcon />
          {fresh ? "Add first expense" : "Add transaction"}
        </Button>
      ) : (
        <ImportFromImage
          existingSources={importSources}
          trigger={(busy) => (
            <Button disabled={busy}>Scan receipt or screenshot</Button>
          )}
        />
      )}
    </div>
  );
  const account = (card: (typeof cards)[number]) => {
    return (
      <AccountCard
        key={card.source}
        {...card}
        selected={selected === card.source}
        balanceLabel={card.balanceLabel}
        onSelect={() => setAccountSource(card.source)}
        onOpening={
          card.needsBalance ? () => setOpening(card.source) : undefined
        }
        menu={
          <SourceTabMenu
            source={card.source}
            label={card.label}
            reimport={csvSources.includes(card.source)}
            onOpening={card.canSet ? () => setOpening(card.source) : undefined}
            cashActions={
              card.source === MANUAL_SOURCE
                ? {
                    onWithdraw: banks.length
                      ? () => onAdd("withdrawal")
                      : undefined,
                    onExchange: cash.openExchange,
                  }
                : undefined
            }
          />
        }
      />
    );
  };
  const visible = cards.slice(0, 3);
  const more = cards.slice(3);
  return (
    <div className="grid min-w-0 gap-3">
      {fresh ? (
        <>
          <div className="grid gap-1">
            <h1 className="text-xl font-semibold tracking-tight">
              What did you spend today?
            </h1>
            <p className="text-muted-foreground text-sm">
              You can add your balance later.
            </p>
          </div>
          {add}
        </>
      ) : (
        <div className="grid min-w-0 gap-1 pb-1">
          <div className="text-muted-foreground flex flex-wrap items-center gap-1 text-sm font-medium">
            <span className="mr-auto flex items-center">
              {title}
              <AmountsToggle />
            </span>
            <div className="contents">
              {addSources.length >= 2 && (
                <AddAccountCard onAdded={setOpening} />
              )}
              <SourceTabMenu source={ALL_SOURCES} label="All accounts" />
            </div>
          </div>
          <p className="text-3xl font-semibold tracking-tight wrap-anywhere tabular-nums">
            {amount}
          </p>
          {note && <p className="text-muted-foreground text-xs">{note}</p>}
        </div>
      )}
      <div className="bg-card border-border grid min-w-0 gap-1 rounded-[var(--radius)] border py-1">
        {visible.map(account)}
        {more.length > 0 && (
          <details open={more.some((c) => c.source === selected)}>
            <summary className="text-muted-foreground cursor-pointer px-4 py-3 text-sm">
              {more.length} more {more.length === 1 ? "account" : "accounts"}
            </summary>
            {more.map(account)}
          </details>
        )}
        {selected !== ALL_SOURCES && (
          <Button variant="link" onClick={() => onChange(ALL_SOURCES)}>
            Show all accounts
          </Button>
        )}
        {addSources.length > 0 && transferTargets.length > 1 && (
          <QuickActions
            canWithdraw={banks.length > 0 && addSources.includes(MANUAL_SOURCE)}
            onAdd={onAdd}
          />
        )}
        {addSources.length < 2 && (
          <AddAccountCard first={cashOnly} onAdded={setOpening} />
        )}
      </div>
      {!fresh && add}

      {active && (
        <DashboardPanel
          open
          title={active.label}
          onClose={() => setAccountSource(null)}
        >
          <DrawerCloseButton className="inline-flex" />
          <div>
            <p className="text-muted-foreground text-sm">
              {active.balanceLabel}
            </p>
            <p className="text-2xl font-semibold wrap-anywhere tabular-nums">
              {active.amount}
            </p>
            {active.note && (
              <p className="text-muted-foreground text-sm">{active.note}</p>
            )}
          </div>
          <div className="bg-card grid gap-1 rounded-[var(--radius)] border p-1 *:h-11 *:justify-start">
            {active.canSet && (
              <Button
                variant="ghost"
                onClick={() => leaveAccount(() => setOpening(active.source))}
              >
                Starting balance
              </Button>
            )}
            {transferTargets.length > 1 &&
              addSources.includes(active.source) && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    leaveAccount(() => onAdd("transfer", active.source))
                  }
                >
                  Transfer between accounts
                </Button>
              )}
            {banks.includes(active.source) &&
              addSources.includes(MANUAL_SOURCE) && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    leaveAccount(() => onAdd("withdrawal", active.source))
                  }
                >
                  Withdraw cash
                </Button>
              )}
            <Button
              variant="ghost"
              onClick={() => leaveAccount(() => onChange(active.source))}
            >
              View transactions
            </Button>
          </div>
          <AddAccountCard
            onAdded={(source) => leaveAccount(() => setOpening(source))}
          />
        </DashboardPanel>
      )}
      {opening && (
        <OpeningBalanceDialog
          open
          key={opening}
          source={opening}
          label={labelOf(opening)}
          declared={accountCurrencies[opening] ?? []}
          openings={openings[opening]}
          onOpenChange={(open) => {
            if (!open) setOpening(null);
          }}
        />
      )}
      <CashActionDrawer
        open={cash.open}
        action={cash.shownAction}
        onClose={cash.close}
        withdrawalSources={banks}
      />
    </div>
  );
}

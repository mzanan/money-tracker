"use client";

import { Button } from "@/components/ui/button";
import { OpeningBalanceDialog } from "@/components/settings/openingBalanceDialog";
import { canTakeOpening } from "@/lib/openingBalance";
import { CashActionDrawer } from "@/components/cash/cashActionDrawer";
import { cn } from "@/lib/utils";

import { AccountCard } from "./accountCard";
import { AddAccountCard } from "./addAccountCard";
import { SourceTabMenu } from "./sourceTabMenu";
import { TabStripArrow } from "./tabStripArrow";
import { useAccountCards } from "./useAccountCards";

export function AccountCards({
  balanceHint,
  dismissHint,
  sources,
  csvSources,
  withdrawalSources,
  selected,
  onChange,
}: {
  balanceHint: string | null;
  dismissHint: () => void;
  sources: string[];
  csvSources: string[];
  withdrawalSources: string[];

  selected: string;
  onChange: (source: string) => void;
}) {
  const {
    cards,
    opening,
    setOpening,
    labelOf,
    accountCurrencies,
    openings,
    scrollerRef,
    contentRef,
    scroll,
    carousel,
    cash,
    cashActions,
  } = useAccountCards({
    sources,
    selected,
    onChange,
    withdrawalSources,
  });

  return (
    <div>
      {balanceHint &&
        !openings[balanceHint] &&
        cards.some((card) => card.source === balanceHint) && (
          <div className="bg-primary/10 rounded-card mb-2 p-3 text-sm wrap-anywhere">
            <p>
              How much was in {labelOf(balanceHint)} before this expense? Your
              opening balance doesn’t count as income.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  setOpening(balanceHint);
                  dismissHint();
                }}
              >
                Set balance
              </Button>
              <Button variant="ghost" onClick={dismissHint}>
                Not now
              </Button>
            </div>
          </div>
        )}
      <div className="@container relative -mx-4 sm:-mx-1.5">
        <div
          ref={scrollerRef}
          className="snap-x snap-mandatory scroll-px-4 scrollbar-none overflow-x-auto overflow-y-hidden px-4 py-2 sm:scroll-px-1.5 sm:px-1.5 lg:snap-none"
        >
          <div
            ref={contentRef}
            role="tablist"
            aria-label="Accounts"
            className="flex w-max min-w-full gap-3 max-lg:after:w-[max(0px,calc(100cqw_-_var(--spacing-account-card)_-_2.75rem))] max-lg:after:shrink-0 max-lg:after:content-[''] lg:[&>*]:grow"
          >
            {cards.map((card) => (
              <AccountCard
                key={card.source}
                {...card}
                onSelect={() => onChange(card.source)}
                menu={
                  card.source === "all" ? null : (
                    <SourceTabMenu
                      onOpening={
                        canTakeOpening(card.source)
                          ? () => setOpening(card.source)
                          : undefined
                      }
                      source={card.source}
                      label={card.label}
                      cashActions={
                        card.source === "manual" ? cashActions : undefined
                      }
                      reimport={csvSources.includes(card.source)}
                    />
                  )
                }
              />
            ))}
          </div>
        </div>
        {!carousel && (
          <>
            <TabStripArrow
              direction="back"
              visible={scroll.canScrollBack}
              onClick={scroll.scrollBack}
            />
            <TabStripArrow
              direction="forward"
              visible={scroll.canScrollForward}
              onClick={scroll.scrollForward}
            />
          </>
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        {carousel && (
          <div aria-hidden className="flex min-w-0 flex-wrap gap-1">
            {cards.map((card) => (
              <span
                key={card.source}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-500 ease-(--ease-soft)",
                  card.selected
                    ? "bg-foreground/70 w-5"
                    : "bg-foreground/20 w-1.5",
                )}
              />
            ))}
          </div>
        )}
        <AddAccountCard onAdded={onChange} />
      </div>
      {opening && (
        <OpeningBalanceDialog
          open
          key={opening}
          source={opening}
          label={labelOf(opening)}
          declared={accountCurrencies[opening] ?? []}
          preferredCurrency={
            cards.find((card) => card.source === opening)?.currency
          }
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
        withdrawalSources={withdrawalSources}
      />
    </div>
  );
}

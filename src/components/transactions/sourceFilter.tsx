"use client";

import { CashActionDrawer } from "@/components/cash/cashActionDrawer";
import { useCashActionDrawer } from "@/components/cash/useCashActionDrawer";

import { AddAccountTab } from "./addAccountTab";
import { ImportFromImage } from "./importFromImage";
import { SourceTab } from "./sourceTab";
import { SourceTabMenu } from "./sourceTabMenu";
import { TabStripArrow } from "./tabStripArrow";
import { useSourceFilter } from "./useSourceFilter";
import { useTabStripOverflow } from "./useTabStripOverflow";
import { useTabStripScroll } from "./useTabStripScroll";

interface Props {
  sources: string[];
  csvSources: string[];
  withdrawalSources: string[];
  selected: string;
  onChange: (source: string) => void;
}

export function SourceFilter({
  sources,
  csvSources,
  withdrawalSources,
  selected,
  onChange,
}: Props) {
  const { allTabSources, tabSources, labelOf } = useSourceFilter({
    sources,
    selected,
    onChange,
  });
  const {
    rowRef,
    scrollerRef,
    contentRef,
    actionsRef,
    accountLabelRef,
    importLabelRef,
    compact,
  } = useTabStripOverflow();
  const scroll = useTabStripScroll({
    scrollerRef,
    contentRef,
    selected,
    tabs: tabSources,
  });
  const cash = useCashActionDrawer();
  const cashActions = {
    onWithdraw: withdrawalSources.length > 0 ? cash.openWithdraw : undefined,
    onExchange: cash.openExchange,
  };

  return (
    <div className="flex items-center justify-between gap-3">
      <div
        ref={rowRef}
        className="border-border/60 -mx-4 flex min-w-0 flex-1 border-b sm:mx-0"
      >
        <div className="relative min-w-0">
          <div
            ref={scrollerRef}
            className="scrollbar-none overflow-x-auto overflow-y-hidden pl-4 sm:pl-0"
          >
            <div ref={contentRef} role="tablist" className="flex w-max gap-5">
              <SourceTab
                selected={selected === "all"}
                onClick={() => onChange("all")}
                menu={<SourceTabMenu source="all" label="All" />}
              >
                All
              </SourceTab>
              {tabSources.map((src) => (
                <SourceTab
                  key={src}
                  selected={selected === src}
                  onClick={() => onChange(src)}
                  menu={
                    <SourceTabMenu
                      source={src}
                      label={labelOf(src)}
                      cashActions={src === "manual" ? cashActions : undefined}
                      reimport={csvSources.includes(src)}
                    />
                  }
                >
                  {labelOf(src)}
                </SourceTab>
              ))}
            </div>
          </div>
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
        </div>
        <div
          ref={actionsRef}
          className="flex shrink-0 items-center gap-5 pr-4 pl-5 sm:pr-0"
        >
          <AddAccountTab
            onAdded={onChange}
            compact={compact}
            labelRef={accountLabelRef}
          />
          <ImportFromImage
            existingSources={allTabSources}
            compact={compact}
            labelRef={importLabelRef}
          />
        </div>
      </div>
      <CashActionDrawer
        open={cash.open}
        action={cash.shownAction}
        onClose={cash.close}
        withdrawalSources={withdrawalSources}
      />
    </div>
  );
}

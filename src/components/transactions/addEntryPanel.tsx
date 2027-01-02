"use client";

import { useState } from "react";
import { useSettings } from "@/hooks/useSettings";
import {
  addableSources,
  withdrawalAvailableFor,
} from "@/lib/constants/sources";
import type { MonthlyLedger } from "@/lib/data/monthlyLedger";
import { MoveMoneyForm } from "./moveMoneyForm";
import { EntryTypeTabs } from "./entryTypeTabs";
import type { EntryType } from "@/lib/entryTypes";

import { PanelSettingsLink } from "./panelSettingsLink";
import { QuickAddForm } from "./quickAddForm";
import { useAddEntryPanel } from "./useAddEntryPanel";

export function AddEntryPanel({
  ledger,
  addSources,
  selectedSource,
  recentTags,
  onAdded,
  initialEntryType,
}: {
  ledger: MonthlyLedger;
  addSources: string[];
  selectedSource: string;
  recentTags: string[];
  onAdded: (source?: string) => void;
  initialEntryType: EntryType;
}) {
  const { source, setSource } = useAddEntryPanel({
    addSources,
    selectedSource,
  });

  const settings = useSettings();
  const targets = addableSources(
    ledger.sources,
    settings.archived_sources ?? [],
  );
  const [type, setType] = useState(initialEntryType);
  const options: EntryType[] = ["expense", "income"];
  if (targets.length > 1) options.push("transfer");
  if (addSources.some(withdrawalAvailableFor) && targets.includes("manual"))
    options.push("withdrawal");
  const active = options.includes(type) ? type : "expense";

  if (!source) {
    return (
      <PanelSettingsLink section="accounts">
        Add or unarchive an account to record a transaction
      </PanelSettingsLink>
    );
  }

  return (
    <div className="grid min-w-0 gap-3">
      <EntryTypeTabs value={active} options={options} onChange={setType} />
      {active === "withdrawal" || active === "transfer" ? (
        <MoveMoneyForm
          key={active}
          kind={active}
          ledger={ledger}
          sources={addSources}
          transferTargets={targets}
          selected={selectedSource}
          onAdded={onAdded}
        />
      ) : (
        <QuickAddForm
          recentTags={recentTags}
          source={source}
          onAdded={onAdded}
          autoFocusAmount
          accountOptions={addSources}
          onSourceChange={setSource}
          entryType={active}
          setEntryType={setType}
        />
      )}
    </div>
  );
}

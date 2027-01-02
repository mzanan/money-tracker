"use client";

import { useState } from "react";
import { useSettings } from "@/hooks/useSettings";
import {
  addableSources,
  defaultAddSource,
  withdrawalAvailableFor,
} from "@/lib/constants/sources";
import type { MonthlyLedger } from "@/lib/data/monthlyLedger";
import { MoveMoneyForm } from "./moveMoneyForm";
import { EntryTypeTabs } from "./entryTypeTabs";
import type { EntryType } from "@/lib/entryTypes";

import { PanelSettingsLink } from "./panelSettingsLink";
import { QuickAddForm } from "./quickAddForm";
import type { Kind } from "./kindToggle";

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
  const source = defaultAddSource(selectedSource, addSources);
  const settings = useSettings();
  const targets = addableSources(
    ledger.sources,
    settings.archived_sources ?? [],
  );
  const [type, selectType] = useState(initialEntryType);
  const [visited, setVisited] = useState<EntryType[]>([initialEntryType]);
  function setType(next: EntryType) {
    if (!visited.includes(next)) setVisited([...visited, next]);
    selectType(next);
  }
  const [firstForm, setFirstForm] = useState<Kind>("expense");
  function switchSuggestion(next: Kind) {
    setFirstForm(firstForm === "expense" ? "income" : "expense");
    setVisited(visited.map((item) => (item === active ? next : item)));
    selectType(next);
  }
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
      {(["transfer", "withdrawal"] as const).map(
        (kind) =>
          visited.includes(kind) &&
          options.includes(kind) && (
            <div className="min-w-0" key={kind} hidden={active !== kind}>
              <MoveMoneyForm
                kind={kind}
                ledger={ledger}
                sources={addSources}
                transferTargets={targets}
                selected={selectedSource}
                onAdded={onAdded}
              />
            </div>
          ),
      )}
      {(["expense", "income"] as const).map(
        (kind) =>
          (visited.includes(kind) || active === kind) && (
            <div
              className="min-w-0"
              key={kind === firstForm ? "first" : "second"}
              hidden={active !== kind}
            >
              <QuickAddForm
                switchSuggestion={
                  visited.includes(kind === "expense" ? "income" : "expense")
                    ? undefined
                    : switchSuggestion
                }
                recentTags={recentTags}
                source={source}
                onAdded={onAdded}
                autoFocusAmount={active === kind}
                accountOptions={addSources}
                entryType={kind}
              />
            </div>
          ),
      )}
    </div>
  );
}

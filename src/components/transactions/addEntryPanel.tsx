"use client";

import type { EntryType } from "@/lib/entryTypes";

import { MoveMoneyForm } from "./moveMoneyForm";
import { QuickAddForm } from "./quickAddForm";
import { useAddEntryPanel } from "./useAddEntryPanel";

export function AddEntryPanel({
  importSources,
  addSources,
  transferTargets,
  selectedSource,
  recentTags,
  onAdded,
  initialEntryType,
}: {
  importSources: string[];
  addSources: string[];
  transferTargets: string[];
  selectedSource: string;
  recentTags: string[];
  onAdded: () => void;
  initialEntryType: EntryType;
}) {
  const { source, setSource } = useAddEntryPanel({
    addSources,
    selectedSource,
  });

  if (!source) return null;
  if (initialEntryType === "transfer" || initialEntryType === "withdrawal")
    return (
      <MoveMoneyForm
        kind={initialEntryType}
        sources={addSources}
        transferTargets={transferTargets}
        selected={selectedSource}
        onAdded={onAdded}
      />
    );

  return (
    <QuickAddForm
      importSources={importSources}
      recentTags={recentTags}
      source={source}
      onAdded={onAdded}
      autoFocusAmount
      accountOptions={addSources}
      onSourceChange={setSource}
      initialEntryType={initialEntryType}
    />
  );
}

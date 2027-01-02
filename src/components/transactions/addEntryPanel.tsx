"use client";

import type { EntryType } from "@/lib/entryTypes";

import { PanelSettingsLink } from "./panelSettingsLink";
import { QuickAddForm } from "./quickAddForm";
import { useAddEntryPanel } from "./useAddEntryPanel";

export function AddEntryPanel({
  addSources,
  selectedSource,
  recentTags,
  onAdded,
  initialEntryType,
}: {
  addSources: string[];
  selectedSource: string;
  recentTags: string[];
  onAdded: () => void;
  initialEntryType: EntryType;
}) {
  const { source, setSource } = useAddEntryPanel({
    addSources,
    selectedSource,
  });

  if (!source) {
    return (
      <PanelSettingsLink section="accounts">
        Add or unarchive an account to record a transaction
      </PanelSettingsLink>
    );
  }

  return (
    <QuickAddForm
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

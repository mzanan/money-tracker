"use client";

import { useEffect } from "react";

import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useHeldSources } from "@/hooks/useHeldAccounts";
import { useSettings } from "@/hooks/useSettings";
import {
  homeHiddenSources,
  resolveSourceLabel,
  tabSourcesFrom,
  withoutArchived,
} from "@/lib/constants/sources";

export function useSourceFilter({
  sources,
  selected,
  onChange,
}: {
  sources: string[];
  selected: string;
  onChange: (source: string) => void;
}) {
  const settings = useSettings();
  const accountLabels = useAccountLabels();

  const heldSources = useHeldSources();
  const hiddenSources = homeHiddenSources(
    settings.archived_sources ?? [],
    heldSources,
  );
  const allTabSources = tabSourcesFrom(sources);
  const tabSources = withoutArchived(allTabSources, hiddenSources);

  const selectedHidden = selected !== "all" && hiddenSources.includes(selected);

  useEffect(() => {
    if (selectedHidden) onChange("all");
  }, [selectedHidden, onChange]);

  function labelOf(source: string) {
    return resolveSourceLabel(source, accountLabels);
  }

  return {
    allTabSources,
    tabSources,
    labelOf,
  };
}

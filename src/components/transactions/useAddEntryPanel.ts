"use client";

import { useState } from "react";

import { defaultAddSource } from "@/lib/constants/sources";

export function useAddEntryPanel({
  addSources,
  selectedSource,
}: {
  addSources: string[];
  selectedSource: string;
}) {
  const [picked, setPicked] = useState(() =>
    defaultAddSource(selectedSource, addSources),
  );

  const source =
    picked && addSources.includes(picked)
      ? picked
      : defaultAddSource(selectedSource, addSources);

  return { source, setSource: setPicked };
}

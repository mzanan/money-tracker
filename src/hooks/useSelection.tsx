"use client";
import { useState } from "react";
import type { RowFacts } from "@/types/ledger";
import { createStrictContext } from "./createStrictContext";

function useSelectionState() {
  const [txSelectMode, setMode] = useState(false);
  const [selectedTxs, setSelected] = useState<RowFacts[]>([]);
  function setTxSelectMode(on: boolean) {
    setMode(on);
    setSelected([]);
  }
  function toggleTxSelected(tx: RowFacts) {
    setSelected((rows) =>
      rows.some((t) => t.id === tx.id)
        ? rows.filter((t) => t.id !== tx.id)
        : [...rows, tx],
    );
  }
  return { txSelectMode, selectedTxs, setTxSelectMode, toggleTxSelected };
}
const [Provider, useSelection] =
  createStrictContext<ReturnType<typeof useSelectionState>>("useSelection");
export { useSelection };
export function SelectionProvider({ children }: { children: React.ReactNode }) {
  return <Provider value={useSelectionState()}>{children}</Provider>;
}

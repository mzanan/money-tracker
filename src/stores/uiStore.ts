"use client";
import { createStore, useStore } from "zustand";
import { createStrictContext } from "@/hooks/createStrictContext";

interface UiState {
  firstExpenseId: string | null;
  setFirstExpenseId: (id: string | null) => void;
  lastCurrency: string | null;
  setLastCurrency: (code: string) => void;
}

export function createUiStore() {
  return createStore<UiState>()((set) => ({
    firstExpenseId: null,
    setFirstExpenseId: (firstExpenseId) => set({ firstExpenseId }),
    lastCurrency: null,
    setLastCurrency: (lastCurrency) => set({ lastCurrency }),
  }));
}

const [UiStoreProvider, useSessionStore] =
  createStrictContext<ReturnType<typeof createUiStore>>("useUiStore");
export { UiStoreProvider };
export function useUiStore<T>(selector: (state: UiState) => T) {
  return useStore(useSessionStore(), selector);
}

"use client";
import { createStore, useStore } from "zustand";
import { createStrictContext } from "@/hooks/createStrictContext";

interface UiState {
  lastCurrency: string | null;
  setLastCurrency: (code: string) => void;
}

export function createUiStore() {
  return createStore<UiState>()((set) => ({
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

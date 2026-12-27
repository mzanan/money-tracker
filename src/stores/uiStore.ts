"use client";
import { createStore, useStore } from "zustand";
import { createStrictContext } from "@/hooks/createStrictContext";

interface UiState {
  firstExpenseId: string | null;
  setFirstExpenseId: (id: string | null) => void;
  spotlight: boolean;
  dimSpotlight: () => void;
  lastCurrency: string | null;
  setLastCurrency: (code: string) => void;
}

function pendingExpense(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function createUiStore(userId: string) {
  const key = `mt_pending_opening:${userId}`;
  return createStore<UiState>()((set, get) => ({
    firstExpenseId: pendingExpense(key),
    spotlight: false,
    dimSpotlight: () => set({ spotlight: false }),
    setFirstExpenseId: (firstExpenseId) => {
      const previous = get().firstExpenseId;
      set({ firstExpenseId, spotlight: firstExpenseId !== null });
      try {
        if (firstExpenseId) localStorage.setItem(key, firstExpenseId);
        else if (pendingExpense(key) === previous) localStorage.removeItem(key);
      } catch {
        return;
      }
    },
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

import { afterEach, expect, it, vi } from "vitest";

import { createUiStore } from "./uiStore";

afterEach(() => vi.unstubAllGlobals());

it("restores the pending opening only for its owner without replaying the spotlight", () => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
    removeItem: (key: string) => items.delete(key),
  });
  const original = createUiStore("alice");
  original.getState().setFirstExpenseId("purchase");
  expect(original.getState().spotlight).toBe(true);
  original.getState().dimSpotlight();
  expect(original.getState().firstExpenseId).toBe("purchase");
  expect(createUiStore("bob").getState().firstExpenseId).toBeNull();
  const next = createUiStore("alice");
  expect(next.getState().firstExpenseId).toBe("purchase");
  expect(next.getState().spotlight).toBe(false);
  next.getState().setFirstExpenseId(null);
  expect(createUiStore("alice").getState().firstExpenseId).toBeNull();
});

it("keeps the guide usable if browser storage is disabled", () => {
  vi.stubGlobal("localStorage", undefined);
  const store = createUiStore("alice");
  store.getState().setFirstExpenseId("purchase");
  expect(store.getState().firstExpenseId).toBe("purchase");
  store.getState().setFirstExpenseId(null);
  expect(store.getState().firstExpenseId).toBeNull();
});

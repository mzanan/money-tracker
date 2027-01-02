import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  finishExpenseDraft,
  readExpenseDraft,
  writeExpenseDraft,
  type ExpenseDraft,
} from "./expenseDraft";

const fields = {
  source: "manual",
  amount: "12.",
  currency: "USD",
  description: "Coffee",
  tagsInput: "food",
  fee: "",
  date: "2027-01-02",
  time: "12:15",
  repeat: false,
  repeatFrequency: "MONTHLY",
  repeatInterval: "6",
} as const;
const request = {
  source: "manual",
  amount: 12,
  currency: "USD",
  kind: "expense",
  occurredOn: fields.date,
  submissionId: crypto.randomUUID(),
} as const;
const draft: ExpenseDraft = { savedAt: Date.now(), fields };
beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    getItem: store.get.bind(store),
    setItem: store.set.bind(store),
    removeItem: store.delete.bind(store),
  });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("expires unsent fields exactly thirty minutes after the last change", () => {
  writeExpenseDraft("a", draft);
  vi.setSystemTime(draft.savedAt + 1799999);
  expect(readExpenseDraft("a")).toEqual(draft);
  vi.advanceTimersByTime(1);
  expect(readExpenseDraft("a")).toBeUndefined();
});
it("keeps the exact request until its own confirmation", () => {
  writeExpenseDraft("a", { ...draft, request });
  vi.advanceTimersByTime(86400000);
  finishExpenseDraft("a", crypto.randomUUID());
  expect(readExpenseDraft("a")?.request).toEqual(request);
  finishExpenseDraft("a", request.submissionId);
  expect(readExpenseDraft("a")).toBeUndefined();
});
it("does not leak a draft to another login", () => {
  writeExpenseDraft("a", draft);
  expect(readExpenseDraft("b")).toBeUndefined();
});
it("does not clear new input on a late success", () => {
  writeExpenseDraft("a", draft);
  finishExpenseDraft("a", request.submissionId);
  expect(readExpenseDraft("a")).toEqual(draft);
});
it("handles unavailable storage", () => {
  vi.stubGlobal("sessionStorage", undefined);
  expect(writeExpenseDraft("a", draft)).toBe(false);
  expect(readExpenseDraft("a")).toBeUndefined();
});

it("keeps incomplete fields editable before submission", () => {
  const partial = {
    ...draft,
    fields: { ...fields, date: "", tagsInput: "a,b,c,d,e,f,g,h,i,j,k" },
  };
  writeExpenseDraft("a", partial);
  expect(readExpenseDraft("a")).toEqual(partial);
});

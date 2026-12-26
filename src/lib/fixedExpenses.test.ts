import { describe, expect, it } from "vitest";

import { isFixedTransaction } from "./fixedExpenses";

describe("fixed expenses", () => {
  const rent = { isFixed: null, recurringId: null, note: "  Monthly   Rent " };

  it("leaves an expense variable unless there is an explicit rule", () => {
    expect(isFixedTransaction(rent, [])).toBe(false);
    expect(isFixedTransaction(rent, ["monthly rent"])).toBe(true);
    expect(isFixedTransaction({ ...rent, recurringId: "reminder" }, [])).toBe(
      true,
    );
  });

  it("gives an explicit choice precedence over reminders and labels", () => {
    expect(isFixedTransaction({ ...rent, isFixed: true }, [])).toBe(true);
    expect(
      isFixedTransaction({ ...rent, recurringId: "reminder", isFixed: false }, [
        "monthly rent",
      ]),
    ).toBe(false);
  });
});

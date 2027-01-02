import { expect, it } from "vitest";
import { dueSoon, dueSummary } from "./reminders";
import {
  REMINDER_BANNER_DAYS,
  REMINDER_BELL_DAYS,
} from "./constants/reminders";

it("summarizes only urgent bills above the accounts across a year boundary", () => {
  const today = "2026-12-31";
  const rows = [
    "2027-01-07",
    "2027-01-01",
    "2026-12-31",
    "2026-12-21",
    "2026-12-29",
    "2027-01-08",
  ].map((next_due_on) => ({ next_due_on }));
  expect(dueSummary(dueSoon(rows, today, REMINDER_BANNER_DAYS), today)).toBe(
    "2 overdue · 1 due today · 1 due tomorrow",
  );
  expect(dueSoon(rows, today, REMINDER_BELL_DAYS)).toHaveLength(5);
  expect(dueSoon(rows, "2027-01-10", REMINDER_BANNER_DAYS)).toHaveLength(6);
  expect(dueSoon(rows, "2026-12-10", REMINDER_BANNER_DAYS)).toHaveLength(0);
});

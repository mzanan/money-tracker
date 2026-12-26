import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";

import { adjacentActivityDates } from "@/lib/data/adjacentActivityDates";
import { historyPage } from "@/lib/data/historyPage";
import { postLedgerTransactions } from "@/lib/data/ledgerWrites";
import { monthlyLedger } from "@/lib/data/monthlyLedger";
import { datesBetween } from "@/lib/dates";
import { feeLines, flowLines, transferPosting } from "@/lib/ledger/builders";
import { emptyDraft } from "@/lib/ledger/posting";
import { scaleResolver } from "@/lib/ledger/scale";

import { pool } from "./index";
import { user } from "./schema";
import { forUser } from "./scope";

const owner = new Pool({ connectionString: process.env.DATABASE_URL_OWNER });
const alice = "calendar-alice";
const paired = "calendar-paired";
const bob = "calendar-bob";
const money = { currency: "USD", amount: 10 };
const scaleOf = scaleResolver([]);

function expense(occurredOn: string) {
  return {
    ...emptyDraft(occurredOn),
    lines: flowLines({
      kind: "expense",
      source: "wise",
      money,
      occurredOn,
      scaleOf,
    }),
  };
}

function transfer(sentOn: string, receivedOn: string) {
  return {
    ...emptyDraft(sentOn),
    lines: transferPosting({
      origin: "wise",
      destination: "manual",
      sent: money,
      received: money,
      originFee: 1,
      destinationFee: 1,
      sentOn,
      receivedOn,
      scaleOf,
    }),
  };
}

beforeAll(async () => {
  const now = new Date();
  await drizzle(owner)
    .insert(user)
    .values(
      [alice, bob, paired].map((id) => ({
        id,
        email: `${id}@test.local`,
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      })),
    );
  const split = transfer("2026-10-31", "2026-12-05");
  split.lines.push(...feeLines("wise", money, "2026-12-04", scaleOf));
  await postLedgerTransactions(
    forUser(alice),
    [
      expense("0001-02-01"),
      expense("0001-12-31"),
      expense("2024-02-29"),
      transfer("2026-10-31", "2026-11-01"),
      ...datesBetween("2026-11-02", "2026-11-21").map(expense),
      expense("2026-11-28"),
      expense("2026-11-29"),
      transfer("2026-11-30", "2027-01-02"),
      expense("2026-12-01"),
      expense("2026-12-01"),
      expense("2026-12-01"),
      {
        ...emptyDraft("2026-12-03"),
        lines: feeLines("wise", money, "2026-12-03", scaleOf),
      },
      split,
      expense("2026-12-06"),
      expense("2027-01-01"),
      expense("2027-01-03"),
      expense("9999-11-30"),
    ].map((draft) => ({ draft })),
  );
  await postLedgerTransactions(forUser(bob), [
    { draft: expense("2026-12-02") },
  ]);
});

afterAll(async () => {
  await owner.end();
  await pool().end();
});

it("keeps a transfer receipt accessible before its sending month", async () => {
  await postLedgerTransactions(forUser(paired), [
    { draft: transfer("2026-12-01", "2026-11-30") },
  ]);
  const december = await monthlyLedger(paired, "2026-12-26", "2026-12");
  expect(december.oldest).toBe("2026-11");
  expect(december.newest).toBe("2026-12");
  const november = await monthlyLedger(paired, "2026-12-26", "2026-11");
  expect(november.movements.some((m) => m.occurredOn === "2026-11-30")).toBe(
    true,
  );
});

it("returns one date per outside cell, including receipts and standalone fees", async () => {
  const ledger = await monthlyLedger(alice, "2026-12-26", "2026-11");
  expect(ledger.adjacentActivityDates).toEqual([
    "2026-12-01",
    "2026-12-03",
    "2026-12-05",
  ]);
  expect(ledger.movements.some((m) => m.occurredOn.startsWith("2026-12"))).toBe(
    false,
  );
  const december = await monthlyLedger(alice, "2026-12-26", "2026-12");
  expect(
    december.movements.filter((m) => m.occurredOn === "2026-12-01"),
  ).toHaveLength(3);
  expect(await adjacentActivityDates(forUser(bob), "2026-11")).toEqual([
    "2026-12-02",
  ]);
});

it("includes the sent side even when only the receipt matches a history page", async () => {
  const page = await historyPage(
    alice,
    "2026-12-26",
    "USD",
    { source: "manual", flow: "all" },
    "2026-11-22",
  );
  expect(page.next).toBe("2026-11-01");
  expect(page.movements.map((m) => m.occurredOn)).toEqual([
    "2026-11-01",
    "2026-10-31",
  ]);
  expect(page.matches).toEqual([page.movements[0].id]);
});

it("uses the first and last displayed weeks across a year boundary", async () => {
  expect(await adjacentActivityDates(forUser(alice), "2026-12")).toEqual([
    "2026-11-29",
    "2026-11-30",
    "2027-01-01",
    "2027-01-02",
  ]);
});

it.each([
  ["0001-01", ["0001-02-01"]],
  ["2024-03", ["2024-02-29"]],
  ["2026-02", []],
  ["9999-12", ["9999-11-30"]],
])(
  "respects the displayed weeks and supported years for %s",
  async (month, expected) => {
    expect(await adjacentActivityDates(forUser(alice), month)).toEqual(
      expected,
    );
  },
);

import { createAccount, removeAccount } from "@/lib/actions/accounts";
import { writeFxRatesDaily } from "@/lib/data/fxRatesDaily";
import { importCsvRows } from "@/lib/actions/csvImport";
import { emergencyFund } from "@/lib/ledger/emergencyFund";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
import {
  getEmergencyFund,
  updateEmergencyFund,
} from "@/lib/actions/emergencyFund";
import { storageScale } from "@/lib/constants/currencies";
import {
  postLedgerTransaction,
  deleteLedgerTransactions,
} from "@/lib/data/ledgerWrites";
import { openingExternalId } from "@/lib/externalIds";
import { flowLines, openingLines } from "@/lib/ledger/builders";
import { emptyDraft } from "@/lib/ledger/posting";
import { pool } from "./index";
import { accounts, ledger_transactions, user, user_settings } from "./schema";
import { forUser } from "./scope";

const session = vi.hoisted(() => ({ id: "" }));
vi.mock("@/lib/session", () => ({
  getUser: async () => (session.id ? { id: session.id } : null),
}));
vi.mock("@/lib/preferences.server", () => ({
  userToday: async () => "2026-12-28",
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const owner = new Pool({ connectionString: process.env.DATABASE_URL_OWNER });
const source = "manual";
const currency = "USD";
const reserve = { kind: "reserve", source, currency, amount: 2000 } as const;
const monthly = { kind: "monthly", currency, amount: 800 } as const;
const scope = () => forUser(session.id);
async function tenant() {
  const id = crypto.randomUUID();
  await drizzle(owner)
    .insert(user)
    .values({
      id,
      email: id + "@test.local",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  return id;
}
beforeEach(async () => {
  session.id = await tenant();
});
afterAll(async () => {
  await owner.end();
  await pool().end();
});
async function read() {
  const r = await getEmergencyFund();
  if (!r.ok || !r.data) throw new Error("Could not read fund");
  return r.data;
}
function opening(amount = 5000, currency = "USD", source = "manual") {
  const day = "2026-08-01";
  return postLedgerTransaction(scope(), {
    ...emptyDraft(day),
    lines: openingLines(source, { amount, currency }, day, storageScale),
    externalRefs: [{ origin: source, externalId: openingExternalId(currency) }],
  });
}
function flow(
  amount: number,
  occurredOn: string,
  budgetMonth: string | null = null,
) {
  return postLedgerTransaction(scope(), {
    ...emptyDraft(occurredOn),
    budgetMonth,
    lines: flowLines({
      source,
      kind: amount > 0 ? "income" : "expense",
      money: { amount: Math.abs(amount), currency },
      occurredOn,
      scaleOf: storageScale,
    }),
  });
}

it("derives reserves from balances without posting or duplicating movements", async () => {
  await opening();
  const results = await Promise.all([
    updateEmergencyFund(reserve),
    updateEmergencyFund(reserve),
    updateEmergencyFund(monthly),
  ]);
  expect(results.every((r) => r.ok)).toBe(true);
  expect(await scope().selectFrom(ledger_transactions)).toHaveLength(1);
  expect(await read()).toMatchObject({
    funded: 2000,
    coverageMonths: 2.5,
    accounts: [{ balance: 5000, available: 3000 }],
  });
  await flow(-3500, "2026-12-01");
  expect((await read()).accounts).toMatchObject([
    { funded: 1500, available: 0, shortfall: 500 },
  ]);
  const deposit = await flow(700, "2026-12-02");
  expect((await read()).accounts).toMatchObject([
    { funded: 2000, available: 200, shortfall: 0 },
  ]);
  await deleteLedgerTransactions(scope(), [deposit]);
  expect((await read()).funded).toBe(1500);
  await flow(-1600, "2026-12-03");
  await flow(900, "2026-12-29");
  expect(await read()).toMatchObject({
    funded: 0,
    coverageMonths: 0,
    accounts: [{ balance: -100, available: -100 }],
  });
});

it("keeps unknown balances and missing months distinct from zero", async () => {
  await updateEmergencyFund(reserve);
  await flow(-700, "2026-09-01");
  await flow(-900, "2026-10-01");
  await flow(-100, "2026-12-01");
  expect(await read()).toMatchObject({
    funded: null,
    monthly: null,
    coverageMonths: null,
  });
  await opening();
  await updateEmergencyFund({ ...monthly, amount: 500 });
  await flow(-800, "2026-12-02", "2026-11");
  expect(await read()).toMatchObject({
    estimatedMonthly: 800,
    monthly: 500,
    coverageMonths: 4,
  });
  await updateEmergencyFund({ ...monthly, amount: 0 });
  expect(await read()).toMatchObject({ monthly: 0, coverageMonths: null });
  await updateEmergencyFund({ ...monthly, amount: null });
  expect(await read()).toMatchObject({ monthly: 800, coverageMonths: 2.5 });
  await updateEmergencyFund({ ...reserve, amount: null });
  expect(await read()).toMatchObject({
    accounts: [],
    funded: null,
    coverageMonths: null,
  });
});

it("rejects invalid amounts, held funds, foreign accounts and unauthenticated requests", async () => {
  const first = session.id;
  await scope().insert(accounts, {
    source: "held",
    label: "Deposit",
    purpose: "deposit",
  });
  expect((await updateEmergencyFund({ ...reserve, source: "held" })).ok).toBe(
    false,
  );
  await scope().insert(accounts, {
    source: "bank",
    label: "Bank",
    currency: "USD",
  });
  expect((await updateEmergencyFund({ ...reserve, source: "bank" })).ok).toBe(
    true,
  );
  expect(
    (await updateEmergencyFund({ ...reserve, source: "bank", currency: "EUR" }))
      .ok,
  ).toBe(false);
  await updateEmergencyFund(monthly);
  session.id = await tenant();
  expect(await read()).toMatchObject({ accounts: [], manual: null });
  expect((await updateEmergencyFund({ ...reserve, source: "bank" })).ok).toBe(
    false,
  );
  for (const amount of [0, -1, 1.001, Infinity, Number.MAX_SAFE_INTEGER])
    expect((await updateEmergencyFund({ ...reserve, amount })).ok).toBe(false);
  expect(
    (await updateEmergencyFund({ ...reserve, currency: "VND", amount: 0.5 }))
      .ok,
  ).toBe(false);
  await updateEmergencyFund({ ...monthly, amount: null });
  session.id = first;
  expect((await read()).monthly).toBe(800);
  session.id = "";
  expect((await getEmergencyFund()).ok).toBe(false);
  expect((await updateEmergencyFund(reserve)).ok).toBe(false);
});

it("keeps balances separate by account and currency and counts each target once", async () => {
  await opening();
  await opening(1000, "USD", "bank");
  await opening(3000, "JPY");
  for (const setting of [
    reserve,
    { ...reserve, source: "bank" },
    { ...reserve, currency: "JPY" },
  ]) {
    expect((await updateEmergencyFund(setting)).ok).toBe(true);
  }
  expect((await read()).accounts).toMatchObject([
    { source: "bank", currency: "USD", funded: 1000 },
    { source: "manual", currency: "JPY", funded: 2000 },
    { source: "manual", currency: "USD", funded: 2000 },
  ]);
  await updateEmergencyFund({ ...reserve, currency: "JPY", amount: null });
  expect((await read()).funded).toBe(3000);
});

it("does not infer coverage from an empty fund or a missing rate", () => {
  const today = "2027-02-01";
  const data = { movements: [], ratesByDate: {} };
  const rows = [
    { source, currency: "VND", balance: 25000000, target: 25000000 },
    { source, currency: "USD", balance: 50000, target: 50000 },
  ];
  expect(emergencyFund(rows, monthly, data, currency, today)).toMatchObject({
    funded: null,
    coverageMonths: null,
    months: ["2026-11", "2026-12", "2027-01"],
  });
  const ratesByDate = { [today]: { VND: 25000, USD: 1 } };
  expect(
    emergencyFund(rows, monthly, { ...data, ratesByDate }, currency, today),
  ).toMatchObject({ funded: 1500, coverageMonths: 1.875 });
  expect(
    emergencyFund([], monthly, data, currency, today).coverageMonths,
  ).toBeNull();
  expect(
    emergencyFund(
      rows,
      { amount: 800, currency: "EUR" },
      { ...data, ratesByDate },
      currency,
      today,
    ).coverageMonths,
  ).toBeNull();
});

it("uses imported months immediately and excludes repeat imports", async () => {
  await opening();
  await updateEmergencyFund(reserve);
  const rows = ["2026-09-04", "2026-10-15", "2026-11-12"].map(
    (occurredOn, index) => ({
      currency,
      occurredOn,
      description: "Groceries",
      kind: "expense" as const,
      amount: 700 + 100 * index,
      externalId: occurredOn,
    }),
  );
  await scope().insert(accounts, { source: "wise", label: "Wise", currency });
  const upload = () => importCsvRows({ source: "wise", rows });
  expect(await upload()).toMatchObject({ ok: true, data: { imported: 3 } });
  expect(await upload()).toMatchObject({ ok: true, data: { imported: 0 } });
  expect(await read()).toMatchObject({
    estimatedMonthly: 800,
    coverageMonths: 2.5,
  });
});

it("clears only the removed account's targets before its name is reused", async () => {
  await opening();
  await updateEmergencyFund(reserve);
  expect((await createAccount("Banco")).ok).toBe(true);
  for (const code of ["USD", "JPY"]) {
    expect(
      (
        await updateEmergencyFund({
          ...reserve,
          source: "banco",
          currency: code,
        })
      ).ok,
    ).toBe(true);
  }
  expect(await removeAccount("banco")).toMatchObject({
    data: { removed: true },
  });
  expect((await read()).funded).toBe(2000);
  expect((await createAccount("Banco")).ok).toBe(true);
  await opening(5000, "USD", "banco");
  expect((await read()).accounts).toEqual([
    expect.objectContaining({ source }),
  ]);
});

it("requires rates on or before spending dates for the fund estimate", async () => {
  await scope().insert(user_settings, {
    base_currency: "EUR",
    currencies: ["EUR", "USD"],
  });
  await opening();
  await updateEmergencyFund(reserve);
  for (const month of ["09", "10", "11"]) {
    await flow(-800, `2026-${month}-10`);
  }
  const rate = (date: string, EUR: number) =>
    writeFxRatesDaily({ date, rates: { USD: 1, EUR }, source: "test" });
  await rate("2026-12-28", 0.9);
  expect(await read()).toMatchObject({
    funded: 1800,
    estimatedMonthly: null,
    coverageMonths: null,
  });
  await rate("2026-09-10", 0.8);
  expect((await read()).estimatedMonthly).toBe(640);
});

it("divides before rounding converted amounts", () => {
  const today = "2026-12-28";
  const result = emergencyFund(
    [{ source, currency: "VND", balance: 1000, target: 1000 }],
    { currency: "VND", amount: 300 },
    { movements: [], ratesByDate: { [today]: { USD: 1, VND: 25000 } } },
    currency,
    today,
  );
  expect(result.coverageMonths).toBeCloseTo(1000 / 300, 10);
});

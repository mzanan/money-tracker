import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client, Pool, type QueryConfig } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { getMonthPageData } from "@/lib/data/monthData";
import { TIMEZONE_COOKIE } from "@/lib/preferences";
import { pool } from "./index";
import { fx_rates_daily, user, user_settings } from "./schema";

vi.mock("next/headers", () => ({
  cookies: async () =>
    new Map([[TIMEZONE_COOKIE, { value: "Pacific/Honolulu" }]]),
}));

const owner = new Pool({ connectionString: process.env.DATABASE_URL_OWNER });
const db = drizzle(owner);
const date = "2032-01-01";
const ids = ["month-saved", "month-device", "month-defaults"];

beforeAll(async () => {
  const now = new Date();
  await db.insert(user).values(
    ids.map((id) => ({
      id,
      email: id + "@example.test",
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    })),
  );
  await db.insert(user_settings).values([
    {
      user_id: ids[0],
      base_currency: "EUR",
      currencies: ["VND"],
      timezone: "Asia/Ho_Chi_Minh",
    },
    {
      user_id: ids[1],
      base_currency: "USD",
      currencies: ["JPY"],
      timezone: "invalid",
    },
  ]);
  await db.insert(fx_rates_daily).values({
    date,
    source: "month-test",
    rates: { USD: 1, EUR: 0.8, VND: 25000, JPY: 150 },
  });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime("2032-01-01T19:00:00Z");
});

afterAll(async () => {
  vi.useRealTimers();
  await db.delete(fx_rates_daily).where(eq(fx_rates_daily.date, date));
  await owner.end();
  await pool().end();
});

it.each([true, false])(
  "reads monthly preferences once with the owner and device timezone rules (home=%s)",
  async (home) => {
    const query = vi.spyOn(Client.prototype, "query");
    try {
      const saved = await getMonthPageData(ids[0], "2032-01", home);
      const reads = query.mock.calls
        .map(([statement]: [string | QueryConfig, ...unknown[]]) =>
          typeof statement === "string" ? statement : statement.text,
        )
        .filter((sql) => sql.includes('from "user_settings"'));
      expect(reads).toHaveLength(1);
      expect(reads[0]).not.toContain("ai_api_key");
      expect(saved.today).toBe("2032-01-02");
      expect(saved.ratesByDate[saved.today]).toEqual({
        USD: 1,
        EUR: 0.8,
        VND: 25000,
      });
      const device = await getMonthPageData(ids[1], "2032-01", home);
      expect(device.today).toBe(date);
      expect(device.ratesByDate[date]).toEqual({ USD: 1, JPY: 150 });
      const defaults = await getMonthPageData(ids[2], "2032-01", home);
      expect(defaults.today).toBe(date);
      expect(defaults.ratesByDate[date]).toEqual({ USD: 1 });
    } finally {
      query.mockRestore();
    }
  },
);

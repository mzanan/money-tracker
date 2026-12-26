import { desc, lte, sql } from "drizzle-orm";

import { shared } from "@/lib/db/scope";
import { fx_rates_daily } from "@/lib/db/schema";
import { isValidCalendarDate } from "@/lib/dates";
import { INCOMPLETE_DAILY_SOURCES } from "@/lib/fx/historicalRates";
import type { FxRates } from "@/types/db";

export interface FxRatesDailyRow {
  date: string;
  rates: FxRates;
  source: string;
}

export async function writeFxRatesDaily(row: FxRatesDailyRow): Promise<void> {
  const values = {
    rates: row.rates,
    source: row.source,
    fetched_at: new Date().toISOString(),
  };
  await shared()
    .insert(fx_rates_daily)
    .values({ date: row.date, ...values })
    .onConflictDoUpdate({ target: fx_rates_daily.date, set: values });
}

export async function readFxRatesForDate(
  date: string,
): Promise<FxRatesDailyRow | null> {
  if (!isValidCalendarDate(date)) {
    throw new Error(`Invalid calendar date: ${date}`);
  }
  const row = await shared()
    .select({
      date: fx_rates_daily.date,
      rates: fx_rates_daily.rates,
      source: fx_rates_daily.source,
    })
    .from(fx_rates_daily)
    .where(lte(fx_rates_daily.date, date))
    .orderBy(desc(fx_rates_daily.date))
    .limit(1)
    .then((rows) => rows[0]);
  return row ?? null;
}

export async function listCompleteFxRatesDates(): Promise<Set<string>> {
  const rows = await shared()
    .select({ date: fx_rates_daily.date, source: fx_rates_daily.source })
    .from(fx_rates_daily);
  return new Set(
    rows
      .filter((row) => !INCOMPLETE_DAILY_SOURCES.includes(row.source))
      .map((row) => row.date),
  );
}

export async function readFxRatesDailyFor(
  currencies: ReadonlySet<string>,
  dates?: ReadonlySet<string>,
  reader = shared(),
): Promise<Array<Pick<FxRatesDailyRow, "date" | "rates">>> {
  if (currencies.size === 0) return [];
  const codes = sql.join(
    [...currencies].map((code) => sql`${code}`),
    sql`, `,
  );
  const wanted = dates
    ? sql`and ${fx_rates_daily.date} in (
    (select date from fx_rates_daily where jsonb_typeof(rates)='object' order by date limit 1)
    union
    select (select date from fx_rates_daily where date <= day and jsonb_typeof(rates)='object'
      and rates ? code and (rates ->> code)::numeric <> 0 order by date desc limit 1)
    from unnest(${sql.param([...dates])}::date[]) day cross join unnest(${sql.param([...currencies])}::text[]) code
  )`
    : sql.empty();
  return reader
    .select({
      date: fx_rates_daily.date,
      rates: sql<FxRates>`coalesce((select jsonb_object_agg(key, value) from jsonb_each(${fx_rates_daily.rates}) where key in (${codes})), '{}'::jsonb)`,
    })
    .from(fx_rates_daily)
    .where(sql`jsonb_typeof(${fx_rates_daily.rates}) = 'object' ${wanted}`);
}

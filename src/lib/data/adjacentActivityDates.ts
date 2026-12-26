import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  isSameMonth,
  startOfWeek,
} from "date-fns";
import { and, eq, inArray } from "drizzle-orm";

import { formatYmd, parseYmd } from "@/lib/dates";
import {
  ledger_accounts as account,
  ledger_entries as entry,
  ledger_transactions as tx,
} from "@/lib/db/schema";
import type { UserScope } from "@/lib/db/scope";

export async function adjacentActivityDates(
  scope: UserScope,
  yearMonth: string,
): Promise<string[]> {
  const month = parseYmd(`${yearMonth}-01`);
  const days = eachDayOfInterval({
    start: startOfWeek(month),
    end: endOfWeek(endOfMonth(month)),
  })
    .filter(
      (day) =>
        !isSameMonth(day, month) &&
        day.getFullYear() >= 1 &&
        day.getFullYear() <= 9999,
    )
    .map(formatYmd);
  if (!days.length) return [];

  const transactionDays = scope
    .select({ day: tx.occurred_on })
    .from(tx, inArray(tx.occurred_on, days));
  const legDays = scope
    .select({ day: entry.occurred_on })
    .from(
      entry,
      and(
        inArray(entry.occurred_on, days),
        inArray(entry.role, ["amount", "withdrawal"]),
      ),
    )
    .innerJoin(
      account,
      and(eq(account.id, entry.account_id), eq(account.kind, "asset")),
    );
  const rows = await transactionDays.union(legDays);
  return rows.map(({ day }) => day).sort();
}

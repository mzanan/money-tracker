import { sql } from "drizzle-orm";

import { forUser, type UserScope } from "@/lib/db/scope";
import { ledger_transactions } from "@/lib/db/schema";

export async function hasLedgerTransactions(
  scope: UserScope,
): Promise<boolean> {
  const rows = await scope
    .select({ id: ledger_transactions.id })
    .from(ledger_transactions)
    .limit(1);
  return rows.length > 0;
}

export async function listTransactionTags(
  userId: string,
): Promise<Array<{ tags: string[] }>> {
  return forUser(userId)
    .select({
      tags: sql<string[]>`array(
 select tag from ledger_transactions t cross join lateral jsonb_array_elements_text(t.tags) tag
 where t.user_id=${userId} group by tag order by max(t.occurred_on) desc,tag)`,
    })
    .from(ledger_transactions)
    .limit(1);
}

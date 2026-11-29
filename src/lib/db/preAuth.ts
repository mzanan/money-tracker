import { sql } from "drizzle-orm";

import { db } from "./index";
import { usage_events } from "./schema";

type AnonymousUsageEvent = {
  event: (typeof usage_events.$inferInsert)["event"];
  detail: string | null;
  country: string | null;
};

export const CALENDAR_TOKEN_LOOKUP = "user_id_for_calendar_token";

export async function findUserIdByCalendarToken(
  token: string,
): Promise<string | null> {
  const result = await db.execute<{ user_id: string | null }>(
    sql`SELECT ${sql.identifier(CALENDAR_TOKEN_LOOKUP)}(${token}) AS user_id`,
  );
  return result.rows[0]?.user_id ?? null;
}

export async function insertAnonymousUsageEvent(
  input: AnonymousUsageEvent,
): Promise<void> {
  await db.insert(usage_events).values({ user_id: null, ...input });
}

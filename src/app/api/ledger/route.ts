import { z } from "zod";
import { getSessionResult } from "@/lib/session";
import { isValidYearMonth, isValidCalendarDate } from "@/lib/dates";
import { getMonthPageData } from "@/lib/data/monthData";
import { getBellReminders } from "@/lib/data/reminders";
import { getUserSettings, getUserTimezone } from "@/lib/data/userSettings";
import { userToday } from "@/lib/preferences.server";
import { historyPage } from "@/lib/data/historyPage";
import { listTransactionTags } from "@/lib/data/ledgerReads";
import { dedupeTags } from "@/lib/tags";
import { noteMatches } from "@/lib/data/noteMatches";
import { CURRENCY_CODES } from "@/lib/constants/currencies";

const body = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("session") }),
  z.object({ kind: z.literal("bell") }),
  z.object({ kind: z.literal("tags") }),
  z.object({
    kind: z.literal("month"),
    month: z.string().refine(isValidYearMonth),
    home: z.boolean(),
  }),
  z.object({ kind: z.literal("suggest"), input: z.string().max(280) }),
  z.object({
    kind: z.literal("history"),
    currency: z.enum(CURRENCY_CODES),
    source: z.string().min(1).max(280),
    flow: z.enum(["all", "income", "expense"]),
    min: z.number().positive().optional(),
    max: z.number().positive().optional(),
    before: z.string().refine(isValidCalendarDate).nullable(),
  }),
]);
function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function POST(request: Request) {
  const session = await getSessionResult();
  if (session.status !== "ok")
    return reply(null, session.status === "none" ? 401 : 503);
  const { user } = session;
  if (user.ledgerSession !== request.headers.get("X-Ledger-Session"))
    return reply(null, 409);
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(null, 400);
  const input = parsed.data;
  if (input.kind === "session") return reply(null);
  if (input.kind === "bell") {
    const settings = await getUserTimezone(user.id);
    return reply(await getBellReminders(user.id, settings?.timezone));
  }
  if (input.kind === "tags")
    return reply(
      dedupeTags((await listTransactionTags(user.id)).flatMap((r) => r.tags)),
    );
  if (input.kind === "month")
    return reply(await getMonthPageData(user.id, input.month, input.home));
  if (input.kind === "suggest")
    return reply(await noteMatches(user.id, input.input));
  const settings = await getUserSettings(user.id);
  return reply(
    await historyPage(
      user.id,
      await userToday(settings?.timezone),
      input.currency,
      input,
      input.before,
    ),
  );
}

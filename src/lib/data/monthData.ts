import { listLocations } from "@/lib/data/locations";
import { getLedgerData } from "@/lib/data/ledgerMovements";
import { getUserSettings } from "@/lib/data/userSettings";
import { todayInTz } from "@/lib/dates";
import { resolveTimezone, userToday } from "@/lib/preferences.server";
import { getConnectedProviders } from "./integrations";
import { monthlyLedger } from "./monthlyLedger";
import { requireUser } from "@/lib/session";
import type { Location } from "@/types/db";
import type { LedgerData } from "@/types/ledger";

export interface MonthPageData {
  yearMonth: string;
  ledger: LedgerData;
  places: Location[];
}

export async function getLegacyMonthPageData(
  yearMonth: string,
): Promise<MonthPageData> {
  const user = await requireUser();
  const settings = await getUserSettings(user.id);
  const timezone = await resolveTimezone(settings?.timezone);

  const [ledger, places] = await Promise.all([
    getLedgerData(user.id, todayInTz(timezone)),
    listLocations(user.id),
  ]);

  return { yearMonth, ledger, places };
}

export async function getMonthPageData(
  userId: string,
  month: string,
  home: boolean,
) {
  const [settings, integrations] = await Promise.all([
    getUserSettings(userId),
    home ? getConnectedProviders(userId) : [],
  ]);
  const today = await userToday(settings?.timezone);
  return monthlyLedger(
    userId,
    today,
    month,
    integrations.map((i) => i.provider),
  );
}

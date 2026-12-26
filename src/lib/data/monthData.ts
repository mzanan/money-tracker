import { getConnectedProviders } from "./integrations";
import { monthlyLedger } from "./monthlyLedger";
import { getUserSettings } from "./userSettings";
import { userToday } from "@/lib/preferences.server";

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

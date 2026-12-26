import { getConnectedProviders } from "./integrations";
import { monthlyLedger } from "./monthlyLedger";
import { userToday } from "@/lib/preferences.server";

export async function getMonthPageData(
  userId: string,
  month: string,
  home: boolean,
) {
  const integrations = home ? await getConnectedProviders(userId) : [];
  return monthlyLedger(
    userId,
    userToday,
    month,
    integrations.map((i) => i.provider),
  );
}

import { redirect } from "next/navigation";

import { BottomNav } from "@/components/layout/bottomNav";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { AnalyticsIdentify } from "@/components/providers/analyticsIdentify";
import { AutoSync } from "@/components/providers/autoSync";
import { ConfirmProvider } from "@/components/providers/confirmProvider";
import { InstallHint } from "@/components/pwa/installHint";
import { MergeBar } from "@/components/transactions/mergeBar";
import { AccountCurrenciesProvider } from "@/hooks/useAccountCurrencies";
import { AccountLabelsProvider } from "@/hooks/useAccountLabels";
import { DayTotalsInAccountProvider } from "@/hooks/useDayTotalsInAccount";
import { HeldAccountsProvider } from "@/hooks/useHeldAccounts";
import { HideAmountsProvider } from "@/hooks/useHideAmounts";
import { SettingsProvider } from "@/hooks/useSettings";
import {
  getAccountCurrencies,
  getAccountLabels,
  getHeldAccounts,
} from "@/lib/data/accounts";
import { getDueSoonCount } from "@/lib/data/reminders";
import { getUserSettings } from "@/lib/data/userSettings";
import {
  readDayTotalsInAccountCookie,
  readDeviceTimezoneCookie,
  readHideAmountsCookie,
} from "@/lib/preferences.server";
import type { SessionUser } from "@/lib/session";

export async function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const [
    settings,
    hideAmounts,
    dayTotalsInAccount,
    accountLabels,
    accountCurrencies,
    heldAccounts,
    deviceTimezone,
  ] = await Promise.all([
    getUserSettings(user.id),
    readHideAmountsCookie(),
    readDayTotalsInAccountCookie(),
    getAccountLabels(user.id),
    getAccountCurrencies(user.id),
    getHeldAccounts(user.id),
    readDeviceTimezoneCookie(),
  ]);

  if (!settings || !settings.onboarded_at) {
    redirect("/onboarding");
  }

  const dueSoonCount = await getDueSoonCount(user.id, settings.timezone);

  return (
    <SettingsProvider value={settings} serverTimezone={deviceTimezone}>
      <AccountLabelsProvider value={accountLabels}>
        <AccountCurrenciesProvider value={accountCurrencies}>
          <HeldAccountsProvider value={heldAccounts}>
            <HideAmountsProvider initial={hideAmounts}>
              <DayTotalsInAccountProvider initial={dayTotalsInAccount}>
                <ConfirmProvider>
                  <AnalyticsIdentify userId={user.id} />
                  <Sidebar reminderCount={dueSoonCount} />
                  <div className="lg:pl-sidebar bg-app-glow flex w-full flex-1 flex-col">
                    <Header reminderCount={dueSoonCount} />
                    <main className="motion-safe:animate-enter mx-auto w-full max-w-xl flex-1 px-4 pt-3 pb-[calc(var(--spacing-bottom-nav)+2.25rem)] lg:max-w-6xl lg:px-10 lg:pt-10 lg:pb-12">
                      {children}
                    </main>
                  </div>
                  <BottomNav />
                  <InstallHint />
                  <MergeBar />
                </ConfirmProvider>
                <AutoSync />
              </DayTotalsInAccountProvider>
            </HideAmountsProvider>
          </HeldAccountsProvider>
        </AccountCurrenciesProvider>
      </AccountLabelsProvider>
    </SettingsProvider>
  );
}

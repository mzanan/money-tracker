import { redirect } from "next/navigation";

import { MobileNavigation } from "@/components/layout/mobileNavigation";
import { Header } from "@/components/layout/header";
import { Sidebar } from "@/components/layout/sidebar";
import { AccountMetadataProvider } from "@/components/providers/accountMetadataProvider";
import { LedgerSession } from "@/components/providers/ledgerSession";
import { AnalyticsIdentify } from "@/components/providers/analyticsIdentify";
import { AutoSync } from "@/components/providers/autoSync";
import { ConfirmProvider } from "@/components/providers/confirmProvider";
import { InstallHint } from "@/components/pwa/installHint";
import { MergeBar } from "@/components/transactions/mergeBar";
import { DayTotalsInAccountProvider } from "@/hooks/useDayTotalsInAccount";
import { HideAmountsProvider } from "@/hooks/useHideAmounts";
import { NumberFormatProvider } from "@/hooks/useNumberFormat";
import { SettingsProvider } from "@/hooks/useSettings";
import { getAccountMetadata } from "@/lib/data/accounts";
import { getBellReminders } from "@/lib/data/reminders";
import { getUserSettings } from "@/lib/data/userSettings";
import {
  readDayTotalsInAccountCookie,
  readDeviceTimezoneCookie,
  readHideAmountsCookie,
  readNumberFormatCookie,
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
    accountMetadata,
    deviceTimezone,
    numberFormat,
  ] = await Promise.all([
    getUserSettings(user.id),
    readHideAmountsCookie(),
    readDayTotalsInAccountCookie(),
    getAccountMetadata(user.id),
    readDeviceTimezoneCookie(),
    readNumberFormatCookie(),
  ]);

  if (!settings || !settings.onboarded_at) {
    redirect("/onboarding");
  }

  const bell = await getBellReminders(user.id, settings.timezone);

  return (
    <LedgerSession
      key={user.ledgerSession}
      session={user.ledgerSession}
      expires={user.expires}
    >
      <SettingsProvider value={settings} serverTimezone={deviceTimezone}>
        <AccountMetadataProvider value={accountMetadata}>
          <NumberFormatProvider initial={numberFormat}>
            <HideAmountsProvider initial={hideAmounts}>
              <DayTotalsInAccountProvider initial={dayTotalsInAccount}>
                <ConfirmProvider>
                  <AnalyticsIdentify userId={user.id} />
                  <Sidebar bell={bell} />
                  <div className="lg:pl-sidebar bg-app-glow flex w-full flex-1 flex-col">
                    <Header bell={bell} />
                    <main className="motion-safe:animate-enter mx-auto w-full max-w-xl flex-1 px-4 pt-3 pb-[calc(var(--spacing-bottom-nav)+2.25rem)] lg:max-w-6xl lg:px-10 lg:pt-10 lg:pb-12">
                      {children}
                    </main>
                  </div>
                  <MobileNavigation />
                  <InstallHint />
                  <MergeBar />
                </ConfirmProvider>
                <AutoSync />
              </DayTotalsInAccountProvider>
            </HideAmountsProvider>
          </NumberFormatProvider>
        </AccountMetadataProvider>
      </SettingsProvider>
    </LedgerSession>
  );
}

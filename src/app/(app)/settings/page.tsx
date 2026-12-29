import { redirect } from "next/navigation";

import { AnalyticsConsentCard } from "@/components/settings/analyticsConsentCard";
import { AppVersion } from "@/components/settings/appVersion";
import { AssistantKeyCard } from "@/components/settings/assistantKeyCard";
import { CalendarFeedCard } from "@/components/settings/calendarFeedCard";
import { DayTotalsCard } from "@/components/settings/dayTotalsCard";
import { ImportedAccountsCard } from "@/components/settings/importedAccountsCard";
import { IntegrationsCard } from "@/components/settings/integrationsCard";
import { NonDailyLabelsCard } from "@/components/settings/nonDailyLabelsCard";
import { NumberFormatCard } from "@/components/settings/numberFormatCard";
import { SettingsForm } from "@/components/settings/settingsForm";
import { SettingsGroup } from "@/components/settings/settingsGroup";
import { SettingsNav } from "@/components/settings/settingsNav";
import { SettingsPanel } from "@/components/settings/settingsPanel";
import { SheetImportCard } from "@/components/settings/sheetImportCard";
import { Heading } from "@/components/ui/heading";
import { ON_HOLD_HINT } from "@/lib/accountPurpose";
import {
  SETTINGS_PAGE,
  SETTINGS_SECTIONS,
} from "@/lib/constants/settingsLayout";
import { getRecentSheetImports } from "@/lib/data/sheetImports";
import { getCsvSources } from "@/lib/data/sources";
import { requireUser } from "@/lib/session";
import { legacySettingsSlug, settingsHref } from "@/lib/settingsNav";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const legacy = legacySettingsSlug((await searchParams).tab);
  if (legacy) redirect(settingsHref(legacy));

  const user = await requireUser();
  const [existingSources, recentImports] = await Promise.all([
    getCsvSources(user.id),
    getRecentSheetImports(user.id),
  ]);

  return (
    <div className={SETTINGS_PAGE}>
      <Heading as="h1" size="page" className="lg:col-span-2">
        Settings
      </Heading>
      <aside className="lg:sticky lg:top-8 lg:self-start">
        <SettingsNav />
      </aside>
      <div className={SETTINGS_SECTIONS}>
        <SettingsPanel slug="profile">
          <SettingsForm />
        </SettingsPanel>
        <SettingsPanel slug="display">
          <NumberFormatCard />
          <DayTotalsCard />
        </SettingsPanel>
        <SettingsPanel slug="non-daily">
          <NonDailyLabelsCard />
        </SettingsPanel>
        <SettingsPanel slug="assistant">
          <AssistantKeyCard />
        </SettingsPanel>
        <SettingsPanel slug="calendar">
          <CalendarFeedCard />
        </SettingsPanel>
        <SettingsPanel slug="privacy">
          <AnalyticsConsentCard />
        </SettingsPanel>
        <SettingsPanel slug="about">
          <AppVersion />
        </SettingsPanel>
        <SettingsPanel slug="accounts">
          <ImportedAccountsCard group="spendable" />
        </SettingsPanel>
        <SettingsGroup title="On hold" hint={ON_HOLD_HINT}>
          <ImportedAccountsCard group="held" />
        </SettingsGroup>
        <SettingsPanel slug="integrations">
          <IntegrationsCard />
        </SettingsPanel>
        <SettingsPanel slug="import">
          <SheetImportCard
            existingSources={existingSources}
            recentImports={recentImports}
          />
        </SettingsPanel>
      </div>
    </div>
  );
}

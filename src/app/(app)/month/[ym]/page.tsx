import { notFound } from "next/navigation";

import { MonthDashboard } from "@/components/transactions/monthDashboard";
import { LedgerProviders } from "@/components/transactions/ledgerProviders";
import { cashWithdrawalSourcesByUsage } from "@/lib/filters";
import { listAccountSources } from "@/lib/data/accounts";
import { getLegacyMonthPageData } from "@/lib/data/monthData";
import { collectSources, csvSourcesFrom } from "@/lib/transactions";
import { getRemindersData } from "@/lib/data/reminders";
import { isValidYearMonth } from "@/lib/dates";
import { requireUser } from "@/lib/session";

export default async function MonthPage({
  params,
}: {
  params: Promise<{ ym: string }>;
}) {
  const { ym } = await params;
  if (!isValidYearMonth(ym)) {
    notFound();
  }

  const user = await requireUser();
  const [data, remindersData, accountSources] = await Promise.all([
    getLegacyMonthPageData(ym),
    getRemindersData(),
    listAccountSources(user.id),
  ]);
  const sources = collectSources(data.ledger.movements, accountSources);
  const csvSources = csvSourcesFrom(data.ledger.movements);

  return (
    <LedgerProviders ledger={data.ledger}>
      <MonthDashboard
        yearMonth={data.yearMonth}
        movements={data.ledger.movements}
        sources={sources}
        csvSources={csvSources}
        withdrawalSources={cashWithdrawalSourcesByUsage(
          sources,
          data.ledger.movements,
        )}
        places={data.places}
        reminders={remindersData.reminders}
        completedReminders={remindersData.completedReminders}
        today={remindersData.today}
      />
    </LedgerProviders>
  );
}

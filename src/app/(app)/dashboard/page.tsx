import { listDebts } from "@/lib/actions/debts";
import { DashboardView } from "@/components/dashboard/dashboardView";
import { LedgerProviders } from "@/components/transactions/ledgerProviders";
import { getHomePageData } from "@/lib/data/homeData";
import { getRemindersData } from "@/lib/data/reminders";

export default async function DashboardPage() {
  const enabled = process.env.DASHBOARD_DEBTS === "1";
  const [data, remindersData, debts] = await Promise.all([
    getHomePageData(),
    getRemindersData(),
    enabled ? listDebts() : undefined,
  ]);

  return (
    <LedgerProviders ledger={data.ledger}>
      <DashboardView
        debts={debts && (debts.ok ? (debts.data ?? null) : null)}
        yearMonth={data.yearMonth}
        movements={data.ledger.movements}
        reminders={remindersData.reminders}
      />
    </LedgerProviders>
  );
}

import { getEmergencyFund } from "@/lib/actions/emergencyFund";
import { listDebts } from "@/lib/actions/debts";
import { DashboardView } from "@/components/dashboard/dashboardView";
import { LedgerProviders } from "@/components/transactions/ledgerProviders";
import { getHomePageData } from "@/lib/data/homeData";
import { getRemindersData } from "@/lib/data/reminders";

export default async function DashboardPage() {
  const enabled = process.env.DASHBOARD_DEBTS === "1";
  const [data, remindersData, debts, fund] = await Promise.all([
    getHomePageData(),
    getRemindersData(),
    enabled ? listDebts() : undefined,
    enabled ? getEmergencyFund() : undefined,
  ]);

  return (
    <LedgerProviders ledger={data.ledger}>
      <DashboardView
        fund={fund && (fund.ok ? (fund.data ?? null) : null)}
        debts={debts && (debts.ok ? (debts.data ?? null) : null)}
        sources={data.sources}
        yearMonth={data.yearMonth}
        movements={data.ledger.movements}
        reminders={remindersData.reminders}
      />
    </LedgerProviders>
  );
}

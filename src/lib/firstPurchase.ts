import { ALL_SOURCES, defaultAddSource } from "@/lib/constants/sources";
import type { MonthlyLedger } from "@/lib/data/monthlyLedger";
import { simpleFlow } from "@/lib/ledger/movements";

type FirstLedger = Pick<
  MonthlyLedger,
  "balances" | "oldest" | "newest" | "yearMonth" | "today" | "movements"
>;

export function firstPurchase(
  ledger: FirstLedger,
  selected: string,
  addSources: string[],
) {
  const { yearMonth, oldest, newest, balances, movements } = ledger;
  if (yearMonth !== ledger.today.slice(0, 7)) return null;

  if (balances.some((row) => row.hasFlow)) {
    if (oldest !== yearMonth || newest !== yearMonth || movements.length !== 1)
      return null;
    const [purchase] = movements;
    const flow = simpleFlow(purchase);
    if (
      flow?.kind !== "expense" ||
      purchase.externalRefs.length ||
      !addSources.includes(flow.source)
    )
      return null;
    if (selected !== ALL_SOURCES && selected !== flow.source) return null;
    return {
      source: flow.source,
      stage: "spent" as const,
      id: purchase.id,
      currency: flow.currency,
    };
  }
  if (oldest || balances.length || movements.length) return null;
  const source = defaultAddSource(selected, addSources);
  return source ? { source, stage: "new" as const } : null;
}

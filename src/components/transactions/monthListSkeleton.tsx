import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";

import { DayHeaderSkeleton } from "./dayHeaderSkeleton";
import { TransactionRowSkeleton } from "./transactionRowSkeleton";

const OPEN_DAY_ROWS = 3;
const CLOSED_DAYS = 3;

export function MonthListSkeleton() {
  return (
    <Surface padding="list" aria-hidden>
      <div className="flex h-9 items-center justify-end px-3">
        <Skeleton className="rounded-control h-7 w-36" />
      </div>
      <DayHeaderSkeleton />
      {Array.from({ length: OPEN_DAY_ROWS }, (_, i) => (
        <TransactionRowSkeleton key={i} />
      ))}
      {Array.from({ length: CLOSED_DAYS }, (_, i) => (
        <DayHeaderSkeleton key={i} />
      ))}
    </Surface>
  );
}

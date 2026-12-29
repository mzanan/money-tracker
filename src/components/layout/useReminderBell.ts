import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { useLedgerSession } from "@/components/providers/ledgerSession";
import { ledgerKey, readLedger } from "@/lib/monthlyClient";
import type { RecurringPayment } from "@/types/db";

export type BellProps = { rows: RecurringPayment[]; today: string };

export function useReminderBell(initialData: BellProps) {
  const [open, setOpen] = useState(false);
  const session = useLedgerSession();
  const { data, isFetching, isError, refetch } = useQuery({
    queryKey: [...ledgerKey, session, "bell"],
    queryFn: ({ signal }) =>
      readLedger<BellProps>(session, { kind: "bell" }, signal),
    initialData,
    meta: { background: true },
    refetchOnMount: false,
  });

  function show() {
    setOpen(true);
    void refetch({ cancelRefetch: false });
  }

  return {
    open,
    show,
    close: () => setOpen(false),
    rows: data.rows,
    today: data.today,
    count: data.rows.length,
    isFetching,
    isError,
  };
}

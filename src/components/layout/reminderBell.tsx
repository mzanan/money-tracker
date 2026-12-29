"use client";

import { DashboardPanel } from "@/components/transactions/dashboardPanel";
import { PaymentTable } from "@/components/reminders/paymentTable";
import { DrawerCloseButton } from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { BellIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { useReminderBell, type BellProps } from "./useReminderBell";

export type { BellProps } from "./useReminderBell";

export function ReminderBell(props: BellProps) {
  const { open, show, close, rows, today, count, isFetching, isError } =
    useReminderBell(props);
  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        className="relative"
        aria-haspopup="dialog"
        onClick={show}
        aria-label={
          isError
            ? "Reminders unavailable"
            : count > 0
              ? `Reminders, ${count} due soon`
              : "Reminders"
        }
      >
        <BellIcon className="size-4" />
        {(isError || count > 0) && (
          <Badge
            size="xs"
            aria-hidden
            className="absolute -top-1 -right-1 min-w-4 px-1"
          >
            {isError ? "!" : count}
          </Badge>
        )}
      </Button>
      <DashboardPanel open={open} onClose={close} title="Payment reminders">
        <DrawerCloseButton className="inline-flex" />
        {isFetching ? (
          <Spinner aria-label="Checking payments" />
        ) : isError ? (
          <div role="alert">
            Could not check payments.{" "}
            <Button variant="link" onClick={show}>
              Try again
            </Button>
          </div>
        ) : count ? (
          <PaymentTable rows={rows} today={today} />
        ) : (
          <p className="text-muted-foreground text-sm">No payments due soon.</p>
        )}
      </DashboardPanel>
    </>
  );
}

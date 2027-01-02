"use client";

import { DashboardPanel } from "@/components/transactions/dashboardPanel";
import { PaymentTable } from "@/components/reminders/paymentTable";
import { DrawerCloseButton } from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { useDrawerStep } from "@/components/transactions/drawerStepContext";
import { ReminderFormStep } from "@/components/reminders/reminderFormStep";
import { BellIcon, PlusIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { useReminderBell, type BellProps } from "./useReminderBell";

function NewReminder() {
  const step = useDrawerStep();
  if (!step) return null;
  return (
    <div className="grid gap-2">
      <Button
        variant="secondary"
        className="min-h-11"
        onClick={() =>
          step.push({
            key: "new-reminder",
            content: (
              <ReminderFormStep
                title="New recurring reminder"
                onBack={step.pop}
              />
            ),
          })
        }
      >
        <PlusIcon />
        New recurring reminder
      </Button>
      <p className="text-muted-foreground text-sm">
        Set a due date without recording an expense. See all reminders in Home →
        Calendar → All.
      </p>
    </div>
  );
}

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
        <NewReminder />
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

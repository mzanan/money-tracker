import { CompletedReminderRow } from "@/components/reminders/completedReminderRow";
import { ReminderRow } from "@/components/reminders/reminderRow";
import type { RecurringPayment } from "@/types/db";

import type { usePayFlow } from "./usePayFlow";

export function CalendarReminderList({
  reminders,
  today,
  payFlow,
  completed = false,
}: {
  reminders: RecurringPayment[];
  today: string;
  payFlow: ReturnType<typeof usePayFlow>;
  completed?: boolean;
}) {
  return (
    <ul className="grid min-w-0 gap-1">
      {reminders.map((reminder) =>
        completed ? (
          <CompletedReminderRow key={reminder.id} reminder={reminder} />
        ) : (
          <ReminderRow
            key={reminder.id}
            reminder={reminder}
            today={today}
            onMarkPaid={() => payFlow.start(reminder)}
            anyPayPending={payFlow.pending}
            paySubmitting={
              payFlow.pending && payFlow.pendingReminderId === reminder.id
            }
          />
        ),
      )}
    </ul>
  );
}

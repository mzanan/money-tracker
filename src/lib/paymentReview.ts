import type { RecurringPayment } from "@/types/db";
import type { ReminderPaymentCandidate } from "@/lib/actions/reminders";

export function paymentDifference(
  reminder: RecurringPayment,
  day: string,
  expense: ReminderPaymentCandidate,
) {
  const differences = [];
  if (reminder.amount !== expense.amount) differences.push("amount");
  if (reminder.currency !== expense.currency) differences.push("currency");
  if (day !== expense.occurredOn) differences.push("payment date");
  if (!differences.length) return null;
  if (differences.length === 1) return `The ${differences[0]} differs.`;
  const last = differences.pop();
  return `The ${differences.join(", ")} and ${last} differ.`;
}

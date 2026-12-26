import { listLocations } from "@/lib/data/locations";
import { getRemindersData } from "@/lib/data/reminders";
import { requireUser } from "@/lib/session";

import { MonthlyView } from "./monthlyView";

export async function HomeDashboard({ month }: { month?: string }) {
  const user = await requireUser();
  const [reminders, places] = await Promise.all([
    getRemindersData(),
    listLocations(user.id),
  ]);
  const initial = month ?? reminders.today.slice(0, 7);
  return (
    <MonthlyView
      key={initial}
      session={user.ledgerSession}
      initial={initial}
      home={!month}
      places={places}
      reminders={reminders.reminders}
      completedReminders={reminders.completedReminders}
    />
  );
}

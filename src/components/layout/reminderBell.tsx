import Link from "next/link";
import { BellIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CALENDAR_PANEL_HREF } from "@/lib/constants/reminders";

export function ReminderBell({ count }: { count: number }) {
  return (
    <Button variant="ghost" size="icon-sm" className="relative" asChild>
      <Link
        href={CALENDAR_PANEL_HREF}
        aria-label={count > 0 ? `Reminders, ${count} due soon` : "Reminders"}
      >
        <BellIcon className="size-4" />
        {count > 0 && (
          <Badge
            size="xs"
            aria-hidden
            className="absolute -top-1 -right-1 min-w-4 px-1"
          >
            {count}
          </Badge>
        )}
      </Link>
    </Button>
  );
}

import { CalendarIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

export function TodayButton({
  day,
  label,
  onClick,
}: {
  day: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="icon-sm-touch"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="text-primary z-10 after:right-0"
    >
      <CalendarIcon className="size-5" strokeWidth={1.75} />
      <span className="absolute inset-x-0 top-[0.79rem] text-center text-[0.5rem] leading-none font-bold tabular-nums">
        {day}
      </span>
    </Button>
  );
}

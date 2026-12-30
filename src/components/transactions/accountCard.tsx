import { BanknoteIcon, LandmarkIcon } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MANUAL_SOURCE } from "@/lib/constants/sources";

export function AccountCard({
  source,
  label,
  selected,
  amount,
  balanceLabel,
  hasActivity,
  note,
  onSelect,
  menu,
  onOpening,
}: {
  source: string;
  label: string;
  selected: boolean;
  amount: string;
  balanceLabel: string;
  hasActivity: boolean;
  note: string | null;
  onSelect: () => void;
  menu: ReactNode;
  onOpening?: () => void;
}) {
  const activityId = useId();
  const amountId = useId();
  const cash = source === MANUAL_SOURCE;
  const Icon = cash ? BanknoteIcon : LandmarkIcon;
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "flex min-w-0 items-center rounded-[var(--radius)] px-2",
        selected && "bg-primary/10",
      )}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        aria-describedby={onOpening && hasActivity ? activityId : amountId}
        onClick={onSelect}
        className="hover:bg-muted flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-[var(--radius)] px-1 py-2 text-left text-sm font-medium"
      >
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            cash ? "bg-income/10 text-income" : "bg-primary/10 text-primary",
          )}
        >
          <Icon className="size-5" />
        </span>
        <span className="min-w-0 flex-1 wrap-anywhere">
          {label}
          {onOpening && hasActivity && (
            <small
              id={activityId}
              className="text-muted-foreground block text-xs font-normal tabular-nums"
            >
              {balanceLabel} {amount}
            </small>
          )}
        </span>
        <span
          id={amountId}
          className="grid max-w-[56%] text-right font-semibold wrap-anywhere tabular-nums"
        >
          {onOpening ? null : amount}
          {note && (
            <small className="text-muted-foreground text-xs font-normal">
              {note}
            </small>
          )}
        </span>
      </button>
      {onOpening && (
        <Button variant="link" className="h-11 px-2" onClick={onOpening}>
          Set balance
        </Button>
      )}
      {menu}
    </div>
  );
}

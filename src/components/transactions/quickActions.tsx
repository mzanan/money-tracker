import { ArrowLeftRightIcon, BanknoteIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EntryType } from "@/lib/entryTypes";

export function QuickActions({
  canWithdraw,
  onAdd,
}: {
  canWithdraw: boolean;
  onAdd: (type: EntryType) => void;
}) {
  return (
    <div className="border-border mx-2 flex items-center justify-evenly border-t py-1">
      <Button
        variant="ghost"
        className="text-primary h-11 flex-1 px-1"
        onClick={() => onAdd("transfer")}
      >
        <ArrowLeftRightIcon />
        Transfer
      </Button>
      {canWithdraw && (
        <>
          <span className="bg-border h-5 w-px" />
          <Button
            variant="ghost"
            className="text-primary h-11 flex-1 px-1"
            onClick={() => onAdd("withdrawal")}
          >
            <BanknoteIcon />
            Withdraw cash
          </Button>
        </>
      )}
    </div>
  );
}

"use client";

import { Loader2Icon } from "lucide-react";

import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { transactionLabel } from "@/lib/transactions";
import { useNumberFormat } from "@/hooks/useNumberFormat";
import { kindSign } from "@/lib/currency";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { TappableRow } from "@/components/ui/tappableRow";

import { MarkPairTransferDialog } from "./markPairTransferDialog";
import { useMergeBar } from "./useMergeBar";

export function MergeBar() {
  const accountLabels = useAccountLabels();
  const { mask } = useHideAmounts();
  const { money } = useNumberFormat();
  const {
    txSelectMode,
    selectedTxs,
    setTxSelectMode,
    choosing,
    setChoosing,
    markingTransfer,
    setMarkingTransfer,
    pending,
    canResolve,
    first,
    second,
    canMarkTransfer,
    expenseTx,
    incomeTx,
    keep,
  } = useMergeBar();

  if (!txSelectMode) return null;

  return (
    <>
      <div className="bg-background border-border fixed inset-x-0 bottom-0 z-40 border-t px-3 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur">
        <div className="mx-auto flex w-full max-w-xl flex-wrap items-center justify-between gap-2">
          <p role="status" className="text-muted-foreground text-sm">
            {second && !canResolve && !canMarkTransfer
              ? "For a transfer, select transactions in different accounts."
              : first
                ? `${selectedTxs.length} of 2 selected`
                : "Select two entries"}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setTxSelectMode(false)}
            >
              Cancel
            </Button>
            {canMarkTransfer && (
              <Button
                variant="secondary"
                size="sm"
                disabled={pending}
                onClick={() => setMarkingTransfer(true)}
              >
                Mark as transfer
              </Button>
            )}
            {canResolve && (
              <Button
                size="sm"
                disabled={pending}
                onClick={() => setChoosing(true)}
              >
                {pending && <Loader2Icon className="animate-spin" />}
                Resolve duplicate
              </Button>
            )}
          </div>
        </div>
      </div>

      <Drawer open={choosing && canResolve} onOpenChange={setChoosing}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Which one do you keep?</DrawerTitle>
            <DrawerDescription className="text-muted-foreground">
              Choose which amount to keep. The other entry will be deleted.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerBody className="gap-2 pb-8">
            {canResolve &&
              [
                [first, second],
                [second, first],
              ].map(([keepTx, removeTx]) => (
                <TappableRow
                  key={keepTx.id}
                  disabled={pending}
                  type="button"
                  bordered
                  justify="between"
                  onClick={() => keep(keepTx, removeTx)}
                >
                  <span className="min-w-0">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="block truncate text-sm font-medium">
                        {transactionLabel(keepTx, accountLabels)}
                      </span>
                    </span>
                    <span className="text-muted-foreground block text-xs">
                      {keepTx.occurredOn}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {mask(
                      kindSign(keepTx.kind) +
                        money(keepTx.amount, keepTx.currency),
                    )}
                  </span>
                </TappableRow>
              ))}
            <Button
              variant="ghost"
              onClick={() => {
                setChoosing(false);
                setTxSelectMode(false);
              }}
            >
              Keep both transactions
            </Button>
          </DrawerBody>
        </DrawerContent>
      </Drawer>

      {canMarkTransfer && (
        <MarkPairTransferDialog
          open={markingTransfer}
          onOpenChange={setMarkingTransfer}
          expenseTx={expenseTx}
          incomeTx={incomeTx}
          onSuccess={() => {
            setMarkingTransfer(false);
            setTxSelectMode(false);
          }}
        />
      )}
    </>
  );
}

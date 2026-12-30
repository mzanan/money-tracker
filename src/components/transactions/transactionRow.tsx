"use client";

import {
  BanknoteIcon,
  BellIcon,
  BellPlusIcon,
  CalendarArrowDownIcon,
  CheckIcon,
  CopyIcon,
  EllipsisIcon,
  PencilLineIcon,
  Trash2Icon,
  WalletIcon,
  CircleCheckIcon,
} from "lucide-react";

import { moveBreakdown } from "@/lib/moneyMove";
import { formatMoney } from "@/lib/currency";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { isAllScope } from "@/lib/ledger/scope";
import { formatDayShort } from "@/lib/dates";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OverflowRow } from "@/components/ui/overflowRow";
import { TappableRow } from "@/components/ui/tappableRow";
import { ReminderForm } from "@/components/reminders/reminderForm";
import { ReminderFormStep } from "@/components/reminders/reminderFormStep";

import { Avatar } from "./avatar";
import { TransactionFormDialog } from "./transactionFormDialog";
import { TransactionFormStep } from "./transactionFormStep";
import { CreditTransferDialog } from "./creditTransferDialog";
import { CreditTransferStep } from "./creditTransferStep";
import { TransactionDetailDialog } from "./transactionDetailDialog";
import { TransactionDetailStep } from "./transactionDetailStep";
import { RowChip } from "./rowChip";
import { useTransactionRow } from "./useTransactionRow";

import type { MovementScope } from "@/lib/ledger/scope";
import type { Movement } from "@/types/ledger";

export function TransactionRow({
  movement,
  scope,
  showDate = false,
  showBudgetMonthBadges = true,
}: {
  movement: Movement;
  scope: MovementScope;
  showDate?: boolean;
  showBudgetMonthBadges?: boolean;
}) {
  const {
    tx,
    amountKind,
    txSelectMode,
    isSelected,
    avatarSeed,
    description,
    canDuplicate,
    canSetReminder,
    canEditReminder,
    transferChangeLabel,
    getDetailMovement,
    handleRowClick,
    amountText,
    convertedText,
    sourceLabel,
    reminderSeed,
    canDelete,
    lockAmountFields,
    editSeed,
    duplicateSeed,
    editActions,
    reminder,
    reminderEdit,
    linkedReminder,
    edit,
    duplicate,
    creditDialog,
    detailDialog,
    inTransit,
    canUndoMoveToCash,
    canShiftMonth,
    isMovedOut,
    chips,
    budgetMonthLabel,
    handleUndoTransfer,
    handleUndoMoveToCash,
    handleDelete,
    handleShiftBudgetMonth,
    stepApi,
    runAfterMenuClose,
  } = useTransactionRow(movement, scope, showDate, showBudgetMonthBadges);

  const { mask } = useHideAmounts();
  const move = isAllScope(scope) ? moveBreakdown(movement) : null;
  const display = ({
    amount,
    currency,
  }: {
    amount: number;
    currency: string;
  }) => mask(formatMoney(amount, currency));

  function openEdit() {
    if (stepApi) {
      runAfterMenuClose(() =>
        stepApi.push({
          key: `edit-${tx.id}`,
          content: (
            <TransactionFormStep
              txId={tx.id}
              seed={editSeed}
              locked={lockAmountFields}
              actions={editActions}
              title="Edit transaction"
              description="Update the details for this transaction."
              submitLabel="Save"
              successMessage="Saved"
              onBack={stepApi.pop}
            />
          ),
        }),
      );
    } else {
      edit.openDialog();
    }
  }

  function openDuplicate() {
    if (stepApi) {
      runAfterMenuClose(() =>
        stepApi.push({
          key: `duplicate-${tx.id}`,
          content: (
            <TransactionFormStep
              seed={duplicateSeed}
              title="Duplicate transaction"
              description="Creates a new transaction prefilled from this one."
              submitLabel="Duplicate"
              successMessage="Duplicated"
              onBack={stepApi.pop}
            />
          ),
        }),
      );
    } else {
      duplicate.openDialog();
    }
  }

  function openSetReminder() {
    if (stepApi) {
      runAfterMenuClose(() =>
        stepApi.push({
          key: `reminder-${tx.id}`,
          content: (
            <ReminderFormStep
              title="Set a reminder"
              seed={reminderSeed}
              onBack={stepApi.pop}
            />
          ),
        }),
      );
    } else {
      reminder.openDialog();
    }
  }

  async function openEditReminder() {
    const loaded = await linkedReminder.load();
    if (!loaded) return;
    if (stepApi) {
      runAfterMenuClose(() =>
        stepApi.push({
          key: `reminder-edit-${tx.id}`,
          content: (
            <ReminderFormStep
              title="Edit reminder"
              reminder={loaded}
              onBack={stepApi.pop}
            />
          ),
        }),
      );
    } else {
      reminderEdit.openDialog();
    }
  }

  function openCredit() {
    if (!inTransit) return;
    if (stepApi) {
      runAfterMenuClose(() =>
        stepApi.push({
          key: `credit-${tx.id}`,
          content: (
            <CreditTransferStep transfer={inTransit} onBack={stepApi.pop} />
          ),
        }),
      );
    } else {
      creditDialog.openDialog();
    }
  }

  function openDetail() {
    if (stepApi) {
      stepApi.push({
        key: `detail-${tx.id}`,
        content: (
          <TransactionDetailStep
            movement={getDetailMovement()}
            chips={chips}
            onBack={stepApi.pop}
          />
        ),
      });
    } else {
      detailDialog.openNow();
    }
  }

  return (
    <TappableRow
      as="div"
      onClick={(event) => handleRowClick(event, openDetail)}
      className={cn(
        "group min-w-0 cursor-pointer",
        isSelected && "bg-primary/10 hover:bg-primary/15",
      )}
    >
      <div className="relative shrink-0">
        <Avatar seed={avatarSeed} />
        {txSelectMode && isSelected && (
          <span className="bg-primary text-primary-foreground absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full">
            <CheckIcon className="size-3" />
          </span>
        )}
      </div>
      {move ? (
        <div className="grid min-w-0 flex-1 gap-1 text-sm wrap-anywhere tabular-nums">
          <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
            <span>{sourceLabel}</span>
            <span>
              {move.fees.length
                ? "Fee " + move.fees.map(display).join(" + ")
                : "No fee"}
            </span>
          </div>
          <span className="text-muted-foreground text-xs">
            Sent {display(move.sent)} · Received {display(move.received)}
          </span>
          {description && (
            <span className="text-muted-foreground truncate text-xs">
              {description}
            </span>
          )}
          {showDate && (
            <span className="text-muted-foreground text-xs">
              {formatDayShort(tx.occurredOn)}
            </span>
          )}
          <OverflowRow>
            {chips
              .filter((chip) => chip.key !== "kind")
              .map((chip) => (
                <RowChip key={chip.key} chip={chip} />
              ))}
          </OverflowRow>
        </div>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <span className="text-foreground block truncate text-sm leading-tight font-medium first-letter:uppercase">
              {description || sourceLabel}
            </span>
            <OverflowRow className="mt-1">
              {chips.map((chip) => (
                <RowChip key={chip.key} chip={chip} />
              ))}
            </OverflowRow>
            {(showDate || description) && (
              <span className="text-muted-foreground text-meta mt-0.5 block truncate">
                {showDate && formatDayShort(tx.occurredOn)}
                {showDate && description ? " · " : ""}
                {description && sourceLabel}
              </span>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end">
            <span
              className={cn(
                "text-sm leading-tight font-semibold tabular-nums",
                isMovedOut
                  ? "text-muted-foreground"
                  : amountKind === "income"
                    ? "text-income"
                    : "text-foreground",
              )}
            >
              {amountText}
            </span>
            {convertedText && (
              <span className="text-muted-foreground text-caption mt-0.5 tabular-nums">
                {convertedText}
              </span>
            )}
          </div>
        </>
      )}
      <div
        className={cn(
          "flex items-center gap-1",
          txSelectMode && "pointer-events-none opacity-30",
        )}
      >
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm-touch"
                disabled={txSelectMode}
                aria-label={`More actions for ${description || sourceLabel}`}
                className="text-muted-foreground hover:text-foreground -mr-0.5"
              >
                <EllipsisIcon />
              </Button>
            }
          />
          <DropdownMenuContent
            align="end"
            className="w-56 max-w-[calc(100vw-2rem)]"
          >
            <DropdownMenuItem onSelect={openEdit}>
              <PencilLineIcon />
              Edit
            </DropdownMenuItem>
            {canDuplicate && (
              <DropdownMenuItem onSelect={openDuplicate}>
                <CopyIcon />
                Duplicate
              </DropdownMenuItem>
            )}
            {inTransit && (
              <DropdownMenuItem onSelect={openCredit}>
                <CircleCheckIcon />
                Mark as credited
              </DropdownMenuItem>
            )}
            {canUndoMoveToCash && (
              <DropdownMenuItem onSelect={handleUndoMoveToCash}>
                <WalletIcon />
                Undo move to Cash
              </DropdownMenuItem>
            )}
            {transferChangeLabel && (
              <DropdownMenuItem onSelect={handleUndoTransfer}>
                <BanknoteIcon />
                {transferChangeLabel}
              </DropdownMenuItem>
            )}
            {canShiftMonth && (
              <DropdownMenuItem onSelect={handleShiftBudgetMonth}>
                <CalendarArrowDownIcon />
                {budgetMonthLabel}
              </DropdownMenuItem>
            )}
            {(canSetReminder || canEditReminder) && <DropdownMenuSeparator />}
            {canSetReminder && (
              <DropdownMenuItem onSelect={openSetReminder}>
                <BellPlusIcon />
                Set recurring reminder
              </DropdownMenuItem>
            )}
            {canEditReminder && (
              <DropdownMenuItem onSelect={openEditReminder}>
                <BellIcon />
                Edit reminder
              </DropdownMenuItem>
            )}
            {canDelete && <DropdownMenuSeparator />}
            {canDelete && (
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onSelect={handleDelete}
              >
                <Trash2Icon />
                Delete
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {edit.mounted && (
        <TransactionFormDialog
          key={edit.key}
          txId={tx.id}
          seed={editSeed}
          locked={lockAmountFields}
          actions={editActions}
          open={edit.open}
          onOpenChange={edit.setOpen}
          title="Edit transaction"
          description="Update the details for this transaction."
          submitLabel="Save"
          successMessage="Saved"
        />
      )}
      {reminder.mounted && (
        <ReminderForm
          open={reminder.open}
          onOpenChange={reminder.setOpen}
          title="Set a reminder"
          seed={reminderSeed}
        />
      )}
      {reminderEdit.mounted && linkedReminder.reminder && (
        <ReminderForm
          open={reminderEdit.open}
          onOpenChange={reminderEdit.setOpen}
          title="Edit reminder"
          reminder={linkedReminder.reminder}
        />
      )}
      {creditDialog.mounted && inTransit && (
        <CreditTransferDialog
          transfer={inTransit}
          open={creditDialog.open}
          onOpenChange={creditDialog.setOpen}
        />
      )}
      {detailDialog.mounted && (
        <TransactionDetailDialog
          movement={getDetailMovement()}
          chips={chips}
          onEdit={
            lockAmountFields
              ? undefined
              : () => {
                  detailDialog.setOpen(false);
                  openEdit();
                }
          }
          open={detailDialog.open}
          onOpenChange={detailDialog.setOpen}
        />
      )}
      {duplicate.mounted && (
        <TransactionFormDialog
          key={duplicate.key}
          seed={duplicateSeed}
          open={duplicate.open}
          onOpenChange={duplicate.setOpen}
          title="Duplicate transaction"
          description="Creates a new transaction prefilled from this one."
          submitLabel="Duplicate"
          successMessage="Duplicated"
        />
      )}
    </TappableRow>
  );
}

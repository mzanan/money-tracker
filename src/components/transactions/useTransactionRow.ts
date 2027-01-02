"use client";

import type { MouseEvent } from "react";

import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useDeferredMenuAction } from "@/hooks/useDeferredMenuAction";
import { useDialogState } from "@/hooks/useDialogState";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useLedgerMovements } from "@/hooks/useLedgerMovements";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings, useToday } from "@/hooks/useSettings";
import { undoReminderPayment } from "@/lib/actions/reminders";
import { deleteTransaction } from "@/lib/actions/transactions";
import { undoMoveWithdrawalToCash } from "@/lib/actions/cash";
import { setBudgetMonthShift, unmarkTransfer } from "@/lib/actions/transfers";
import { isAccountCurrency } from "@/lib/accountCurrencies";
import { isBudgetShiftable, timeEditLocked } from "@/lib/ledger/edits";
import { kindOfSource, resolveSourceLabel } from "@/lib/constants/sources";
import { computeNextDue, defaultReminderTitle } from "@/lib/reminders";
import { legSign } from "@/lib/currency";
import { formatMonthShort } from "@/lib/dates";
import {
  isSingleLegWithdrawalExternalId,
  isSyncedExternalId,
  isWithdrawalExternalId,
} from "@/lib/externalIds";
import { canStartReminder } from "@/lib/ledger/candidates";
import { hasBudgetMonthOverride } from "@/lib/ledger/carriedOver";
import {
  crossCurrencyFlow,
  exchangeSides,
  fullMovement,
  pendingTransfer,
  transferEnds,
} from "@/lib/ledger/movements";
import { rowFacts } from "@/lib/ledger/rowFacts";
import { isRowOwnClick } from "@/lib/rowClick";
import { isAllScope, movementAmount } from "@/lib/ledger/scope";
import { amountInCurrency } from "@/lib/ledger/valuation";
import {
  crossCurrencyTexts,
  deleteConfirmText,
  exchangeText,
  rowAmountTexts,
  rowBadgeKind,
  rowBadgeLabel,
  rowChipItems,
  transferLabel,
} from "@/lib/transactionDisplay";
import { useRatesByDate } from "@/hooks/useRatesByDate";
import { moveBreakdown, transferChange } from "@/lib/moneyMove";
import { canMatchMovement } from "@/lib/ledger/matching";
import { useSelection } from "@/hooks/useSelection";

import { useLinkedReminder } from "@/components/reminders/useLinkedReminder";
import type { ReminderSeed } from "@/components/reminders/useReminderForm";

import { useDrawerStep } from "./drawerStepContext";

import type { MovementScope } from "@/lib/ledger/scope";
import type { Movement } from "@/types/ledger";

export function useTransactionRow(
  movement: Movement,
  scope: MovementScope,
  showDate = false,
  showBudgetMonthBadges = true,
) {
  const settings = useSettings();
  const accountCurrencies = useAccountCurrencies();
  const today = useToday();
  const accountLabels = useAccountLabels();
  const ratesByDate = useRatesByDate();
  const movements = useLedgerMovements();
  const tx = rowFacts(movement, scope);
  const remove = useServerAction();
  const transfer = useServerAction();
  const budgetMonthShift = useServerAction();
  const runAfterMenuClose = useDeferredMenuAction();
  const stepApi = useDrawerStep();
  const reminder = useDialogState(runAfterMenuClose);
  const reminderEdit = useDialogState(runAfterMenuClose);
  const linkedReminder = useLinkedReminder(movement.recurringId);
  const edit = useDialogState(runAfterMenuClose);
  const duplicate = useDialogState(runAfterMenuClose);
  const creditDialog = useDialogState(runAfterMenuClose);
  const detailDialog = useDialogState(runAfterMenuClose);
  const inTransit = pendingTransfer(movement);

  const isTransfer = tx.isTransfer;
  const isOpening = tx.isOpening;
  const isWithdrawal = isWithdrawalExternalId(tx.externalId);
  const canMoveToCash =
    isSingleLegWithdrawalExternalId(tx.externalId) &&
    !isTransfer &&
    tx.kind === "expense";
  const canUndoMoveToCash = isWithdrawal && isTransfer;
  const isSynced = kindOfSource(tx.source) === "api";
  const canDelete = !isSynced && !isTransfer && !movement.paymentRevisionId;
  const cross = crossCurrencyFlow(movement);
  const lockAmountFields =
    isSynced || isTransfer || isWithdrawal || isOpening || cross !== null;
  const isFlowRow = !isOpening;
  const canDuplicate = isFlowRow;
  const canSetReminder = canStartReminder(movement);
  const canEditReminder = isFlowRow && movement.recurringId != null;
  const change =
    isTransfer && !canUndoMoveToCash
      ? transferChange(movement, accountLabels)
      : null;
  const canMarkTransfer =
    isFlowRow && !isTransfer && !isWithdrawal && !canUndoMoveToCash;
  const badge = rowBadgeKind({
    isOpening,
    isWithdrawal,
    inTransit: isTransfer && Boolean(inTransit),
    isTransfer,
  });
  const badgeLabel = badge ? rowBadgeLabel(badge) : null;
  const canChangeSource =
    !isTransfer &&
    !isOpening &&
    (!isSynced || !isSyncedExternalId(tx.externalId));
  const canShiftMonth =
    isBudgetShiftable(movement) || hasBudgetMonthOverride(movement);
  const realMonth = tx.occurredOn.slice(0, 7);
  const isMovedOut =
    showBudgetMonthBadges && !showDate && hasBudgetMonthOverride(movement);
  const isCarriedOver =
    showBudgetMonthBadges && showDate && hasBudgetMonthOverride(movement);
  const chips = rowChipItems({
    badgeLabel,
    carriedFrom: isCarriedOver ? realMonth : null,
    movedTo: isMovedOut ? (tx.budgetMonth ?? null) : null,
    tags: tx.tags,
  });
  const budgetMonthLabel = tx.budgetMonth
    ? `Move back to ${formatMonthShort(realMonth)}`
    : "Move to next month";

  const { txSelectMode, selectedTxs, setTxSelectMode, toggleTxSelected } =
    useSelection();
  const isSelected = selectedTxs.some((t) => t.id === tx.id);

  const move = isAllScope(scope) && isTransfer ? moveBreakdown(movement) : null;
  const netTarget = move?.fees.length ? transferEnds(movement)?.to : undefined;
  const raw = movementAmount(
    movement,
    netTarget ?? scope,
    settings.base_currency,
    ratesByDate,
  );
  const shown = netTarget ? { ...raw, kind: "transfer" as const } : raw;
  const inDisplay = amountInCurrency(
    shown,
    settings.base_currency,
    ratesByDate,
  );

  const sign = legSign(
    shown.kind,
    isAllScope(scope) ? movement.leg?.direction : undefined,
  );
  const { hideAmounts, mask } = useHideAmounts();
  const amounts = rowAmountTexts({
    amount: shown.amount,
    currency: shown.currency,
    baseAmount: inDisplay,
    baseCurrency: settings.base_currency,
    accountFirst: isAccountCurrency(
      accountCurrencies[tx.source],
      shown.currency,
    ),
  });
  const sides = exchangeSides(movement);
  const crossTexts = cross ? crossCurrencyTexts(cross) : null;
  const amountText = mask(
    sides
      ? exchangeText(sides)
      : `${sign}${crossTexts?.primary ?? amounts.primary}`,
  );
  const secondary = crossTexts?.secondary ?? amounts.secondary;
  const convertedText =
    hideAmounts || sides || !secondary ? null : mask(secondary);
  const ends = isAllScope(scope) ? transferEnds(movement) : null;
  const sourceLabel = ends
    ? transferLabel(ends, accountLabels, movement.leg?.direction)
    : resolveSourceLabel(tx.source, accountLabels);
  const avatarSeed = tx.tags[0] || sourceLabel;
  const description = tx.note?.trim();
  const reminderSeed: ReminderSeed = {
    label: defaultReminderTitle(description, tx.tags, sourceLabel),
    amount: tx.amount,
    currency: tx.currency,
    source: tx.source,
    frequency: "MONTHLY",
    lastPaidOn: tx.occurredOn,
    nextDueOn: computeNextDue(tx.occurredOn, "MONTHLY"),
    note: null,
    linkTransactionId: movement.id,
  };

  const editSeed = {
    kind: tx.kind,
    amount: tx.amount,
    currency: tx.currency,
    source: tx.source,
    note: tx.note,
    tags: tx.tags,
    occurredOn: tx.occurredOn,
    occurredAt: movement.occurredAt,
    timeLocked: timeEditLocked(movement),
    transferGroup: tx.transferGroup,
    externalId: tx.externalId,
  };
  const duplicateSeed = { ...editSeed, occurredOn: today };
  const editActions = {
    changeAccount: canChangeSource,
    markTransfer: canMarkTransfer,
    moveToCash: canMoveToCash,
  };

  function getDetailMovement() {
    return movement.leg ? fullMovement(movements, movement) : movement;
  }

  function handleRowClick(
    event: MouseEvent<HTMLDivElement>,
    openDetail: () => void,
  ) {
    if (txSelectMode) {
      toggleSelected();
    } else if (isRowOwnClick(event.target, event.currentTarget)) {
      openDetail();
    }
  }

  function toggleSelected() {
    if (canMatchMovement(movement) && (selectedTxs.length < 2 || isSelected))
      toggleTxSelected(tx);
  }

  function handleUndoTransfer() {
    if (!change) return;
    runAfterMenuClose(() =>
      transfer.run(() => unmarkTransfer(tx.id), {
        confirm: tx.budgetMonth
          ? `${change.confirm} The budget month stays ${formatMonthShort(tx.budgetMonth)}.`
          : change.confirm,
        success: change.success,
      }),
    );
  }

  function handleUndoMoveToCash() {
    runAfterMenuClose(() =>
      transfer.run(() => undoMoveWithdrawalToCash(tx.id), {
        confirm:
          "Undo this? The cash entry is removed and the bank charge counts as spending again.",
        success: "Cash entry removed",
      }),
    );
  }

  function handleShiftBudgetMonth() {
    const next = tx.budgetMonth ? 0 : 1;
    const successMessage = next === 1 ? "Moved to next month" : "Moved back";
    runAfterMenuClose(() =>
      budgetMonthShift.run(() => setBudgetMonthShift(tx.id, next), {
        success: successMessage,
      }),
    );
  }

  function handleUndoPayment() {
    const revisionId = movement.paymentRevisionId;
    if (!revisionId) return;
    runAfterMenuClose(() =>
      remove.run(() => undoReminderPayment(movement.id, revisionId), {
        confirm: `Undo this payment? ${description || sourceLabel} (${amountText}) stays in your account. The bill becomes due again.`,
        success: "Payment undone. Expense kept.",
      }),
    );
  }

  function handleDelete() {
    runAfterMenuClose(() =>
      remove.run(() => deleteTransaction(tx.id), {
        confirm: deleteConfirmText({
          label: description || sourceLabel,
          amountText,
          occurredOn: tx.occurredOn,
        }),
        success: "Deleted",
      }),
    );
  }

  return {
    tx,
    amountKind: shown.kind,
    txSelectMode,
    isSelected,
    avatarSeed,
    description,
    canMatch: canMatchMovement(movement),
    startMatching: () => {
      setTxSelectMode(true);
      toggleTxSelected(tx);
    },
    canDuplicate,
    canSetReminder,
    canEditReminder,
    undoLabel: change?.label,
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
    handleUndoPayment,
    handleDelete,
    handleShiftBudgetMonth,
    stepApi,
    runAfterMenuClose,
  };
}

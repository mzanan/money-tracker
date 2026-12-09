"use client";

import type { MouseEvent } from "react";

import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useDeferredMenuAction } from "@/hooks/useDeferredMenuAction";
import { useDialogState } from "@/hooks/useDialogState";
import { useHideAmounts } from "@/hooks/useHideAmounts";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings, useTimezone } from "@/hooks/useSettings";
import {
  deleteTransaction,
  setTransactionFixed,
} from "@/lib/actions/transactions";
import { undoMoveWithdrawalToCash } from "@/lib/actions/cash";
import { setBudgetMonthShift, unmarkTransfer } from "@/lib/actions/transfers";
import { isAccountCurrency } from "@/lib/accountCurrencies";
import { isBudgetShiftable, timeEditLocked } from "@/lib/ledger/edits";
import { kindOfSource, resolveSourceLabel } from "@/lib/constants/sources";
import { computeNextDue, defaultReminderTitle } from "@/lib/reminders";
import { legSign } from "@/lib/currency";
import { formatMonthShort, todayInTz } from "@/lib/dates";
import {
  isSingleLegWithdrawalExternalId,
  isSyncedExternalId,
  isWithdrawalExternalId,
} from "@/lib/externalIds";
import { isFixedTransaction } from "@/lib/fixedExpenses";
import { hasBudgetMonthOverride } from "@/lib/ledger/carriedOver";
import {
  crossCurrencyFlow,
  exchangeSides,
  isFeeRemnant,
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
import { useUiStore } from "@/stores/uiStore";

import { useLinkedReminder } from "@/components/reminders/useLinkedReminder";
import type { ReminderSeed } from "@/components/reminders/useReminderForm";

import { useDrawerStep } from "./drawerStepContext";

import type { MovementScope } from "@/lib/ledger/scope";
import type { Movement } from "@/types/ledger";

const NO_RECURRING_NOTES = new Set<string>();

export function useTransactionRow(
  movement: Movement,
  scope: MovementScope,
  showDate = false,
  showBudgetMonthBadges = true,
  recurringNotes: Set<string> = NO_RECURRING_NOTES,
) {
  const settings = useSettings();
  const accountCurrencies = useAccountCurrencies();
  const timezone = useTimezone();
  const accountLabels = useAccountLabels();
  const ratesByDate = useRatesByDate();
  const tx = rowFacts(movement, scope);
  const remove = useServerAction();
  const transfer = useServerAction();
  const fixedToggle = useServerAction();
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
  const inTransit = isFeeRemnant(movement) ? null : pendingTransfer(movement);

  const readOnly = isFeeRemnant(movement);
  const isTransfer = tx.isTransfer;
  const isOpening = tx.isOpening;
  const isWithdrawal = isWithdrawalExternalId(tx.externalId);
  const canMoveToCash =
    isSingleLegWithdrawalExternalId(tx.externalId) &&
    !isTransfer &&
    tx.kind === "expense";
  const canUndoMoveToCash = isWithdrawal && isTransfer;
  const isSynced = kindOfSource(tx.source) === "api";
  const canDelete = !isSynced && !isTransfer;
  const cross = crossCurrencyFlow(movement);
  const lockAmountFields =
    isSynced || isTransfer || isWithdrawal || isOpening || cross !== null;
  const isFlowRow = !isOpening;
  const canDuplicate = isFlowRow;
  const canSetReminder = isFlowRow && movement.recurringId == null;
  const canEditReminder = isFlowRow && movement.recurringId != null;
  const canToggleFixed = isFlowRow && !isTransfer;
  const canUndoTransfer = isTransfer && !canUndoMoveToCash;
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

  const txSelectMode = useUiStore((s) => s.txSelectMode);
  const selectedTxs = useUiStore((s) => s.selectedTxs);
  const toggleTxSelected = useUiStore((s) => s.toggleTxSelected);
  const isSelected = selectedTxs.some((t) => t.id === tx.id);

  const shown = movementAmount(
    movement,
    scope,
    settings.base_currency,
    ratesByDate,
  );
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
  const convertedText =
    hideAmounts || sides ? null : (crossTexts?.secondary ?? amounts.secondary);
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
  const resolvedFixed = isFixedTransaction(
    movement,
    settings.fixed_labels,
    recurringNotes,
  );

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
  const duplicateSeed = { ...editSeed, occurredOn: todayInTz(timezone) };
  const editActions = {
    changeAccount: canChangeSource,
    markTransfer: canMarkTransfer,
    moveToCash: canMoveToCash,
  };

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
    if (!readOnly && !isOpening) toggleTxSelected(tx);
  }

  function handleToggleFixed() {
    const next = !resolvedFixed;
    runAfterMenuClose(() =>
      fixedToggle.run(() => setTransactionFixed(tx.id, next), {
        success: next ? "Marked as non-daily" : "Marked as daily",
      }),
    );
  }

  function handleUndoTransfer() {
    runAfterMenuClose(() =>
      transfer.run(() => unmarkTransfer(tx.id), {
        confirm: tx.budgetMonth
          ? `Undo this transfer? Its rows keep ${formatMonthShort(tx.budgetMonth)} as budget month and can be moved back individually.`
          : "Undo this transfer?",
        success: "Transfer undone",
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
    readOnly,
    avatarSeed,
    description,
    canDuplicate,
    canSetReminder,
    canEditReminder,
    canToggleFixed,
    canUndoTransfer,
    handleRowClick,
    amountText,
    convertedText,
    sourceLabel,
    reminderSeed,
    canDelete,
    lockAmountFields,
    resolvedFixed,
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
    handleToggleFixed,
    handleShiftBudgetMonth,
    stepApi,
    runAfterMenuClose,
  };
}

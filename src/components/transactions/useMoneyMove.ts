"use client";

import { useState, type FormEvent } from "react";
import { useAccountCurrencies } from "@/hooks/useAccountCurrencies";
import { useManualSubmission } from "@/hooks/useManualSubmission";
import type { MonthlyLedger } from "@/lib/data/monthlyLedger";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings, useToday } from "@/hooks/useSettings";
import { accountCurrencyOptions } from "@/lib/accountCurrencies";
import {
  recordCashWithdrawal,
  recordWithdrawalExpense,
} from "@/lib/actions/cash";
import { recordTransfer } from "@/lib/actions/transfers";
import { MANUAL_SOURCE, cashWithdrawalSources } from "@/lib/constants/sources";
import { parseAmountInput, toInputDigits, roundToScale } from "@/lib/currency";
import {
  initialRoute,
  moveDestinations,
  moveCosts,
  retainedMoveCurrencies,
  quoteMove,
  remainingMoveFee,
  type MoveKind,
} from "@/lib/moneyMove";
import { withdrawalChargedAmount } from "@/lib/withdrawal";
import { parseTagsInput } from "@/lib/tags";
import { parseFeeDrafts, clampCreditDate, type FeePayer } from "@/lib/transfer";
import type { FeeDraft } from "./transferFeeFields";
import { useOccurredTime } from "./useOccurredTime";

export interface MoveProps {
  ledger: MonthlyLedger;
  kind: MoveKind;
  sources: string[];
  transferTargets: string[];
  selected: string;
  onAdded: () => void;
}
function emptyFees(atm: boolean): FeeDraft[] {
  return atm ? [{ id: "first", amount: "", payer: "origin" }] : [];
}

export function useMoneyMove({
  ledger,
  kind,
  sources,
  transferTargets,
  selected,
  onAdded,
}: MoveProps) {
  const atm = kind === "withdrawal";

  const settings = useSettings();
  const currencies = useAccountCurrencies();
  const choices = (s: string) =>
    accountCurrencyOptions(currencies[s], settings.currencies);
  const [route, setRoute] = useState(() =>
    initialRoute(sources, selected, kind, transferTargets),
  );
  const origins = atm ? cashWithdrawalSources(sources) : sources;
  const from = origins.includes(route.from) ? route.from : "";
  const destinations = moveDestinations(transferTargets, from, kind);
  const to = destinations.includes(route.to) ? route.to : "";
  const [sent, setTotal] = useState("");
  const [rate, setRate] = useState("");
  function setSent(value: string) {
    setTotal(value);
    setRate("");
  }
  const [received, setReceived] = useState("");
  const [fees, setFees] = useState(() => emptyFees(atm));
  const [atmFeeMode, setAtmFeeMode] = useState(false);
  const [asExpense, setExpense] = useState(false);
  const [pending, setPending] = useState(false);
  const today = useToday();
  const [date, setDate] = useState(today);
  const [creditDate, setCreditDate] = useState("");
  const [note, setNote] = useState("");
  const [tags, setTags] = useState("");
  const time = useOccurredTime();
  const { run, pending: saving } = useServerAction();
  const prepare = useManualSubmission();
  const [left, setLeft] = useState(settings.base_currency);
  const [right, setRight] = useState<string | null>(null);
  const originCodes = choices(from);
  const targetCodes = choices(to);
  const currency = originCodes.includes(left) ? left : originCodes[0];
  const preferred = right ?? currency;
  const target = targetCodes.includes(preferred) ? preferred : targetCodes[0];
  const same = currency === target;
  const automatic = same && !pending && (atm ? !atmFeeMode : fees.length === 0);
  const creditedOn = clampCreditDate(creditDate || date, date);
  const entries = parseFeeDrafts(fees, parseAmountInput);
  const rateValue = parseAmountInput(rate);
  const cashAmount = parseAmountInput(received);
  const converted =
    atm && !same && rateValue && cashAmount
      ? withdrawalChargedAmount({
          received: cashAmount,
          receivedCurrency: target,
          chargedCurrency: currency,
          rate: rateValue,
        })
      : null;
  const totalInput = converted
    ? toInputDigits(
        converted + entries.reduce((sum, fee) => sum + fee.amount, 0),
        currency,
      )
    : sent;
  const quote = quoteMove({
    sent: totalInput,
    received: atmFeeMode ? "" : received,
    currency,
    target,
    fees: entries,
    pending,
    automatic,
  });
  const canToggleFees =
    fees.length === 1 &&
    fees[0].payer === "origin" &&
    (sent ? !quote.error : !received && !fees[0].amount);
  const ready =
    !!from &&
    !!to &&
    from !== to &&
    !!date &&
    !quote.error &&
    (!atm || to === MANUAL_SOURCE);
  function balance(source: string, code: string) {
    return (
      ledger.balances.find(
        (b) => b.kind === "asset" && b.key === source && b.currency === code,
      )?.amount ?? 0
    );
  }
  const hasBalance = (source: string, code: string) =>
    !!ledger.openings[source]?.[code] || ledger.csvSources.includes(source);
  const fromKnown = hasBalance(from, currency);
  function resetAmounts() {
    setSent("");
    setReceived("");
    setFees(emptyFees(atm));
    setAtmFeeMode(false);
  }
  if (left !== currency || right !== target) {
    if (left !== currency || right !== null) resetAmounts();
    setLeft(currency);
    setRight(target);
  }
  function changeRoute(a: string, b: string) {
    const retained = retainedMoveCurrencies(
      currency,
      target,
      choices(a),
      choices(b),
    );
    if (retained) {
      setLeft(retained.currency);
      setRight(retained.target);
    } else {
      resetAmounts();
      setLeft(settings.base_currency);
      setRight(null);
    }
    setRoute({ from: a, to: b });
  }
  function changeOrigin(a: string) {
    const others = moveDestinations(transferTargets, a, kind);
    changeRoute(
      a,
      atm
        ? MANUAL_SOURCE
        : others.length === 1
          ? others[0]
          : a === to
            ? from
            : to,
    );
  }
  function changeCurrency(code: string) {
    resetAmounts();
    setLeft(code);
    setRight(null);
  }
  function changeTarget(code: string) {
    setReceived("");
    setFees(atm ? emptyFees(true) : fees.filter((f) => f.payer === "origin"));
    setAtmFeeMode(false);
    setRate("");
    setRight(code);
  }
  function toggleFees() {
    if (automatic) {
      setFees([
        {
          id: "first",
          payer: "origin",
          amount: toInputDigits(quote.charges?.origin ?? 0, currency),
        },
      ]);
    } else {
      setReceived(
        quote.charges?.origin && quote.credit != null
          ? toInputDigits(quote.credit, target)
          : "",
      );
      setFees(emptyFees(true));
    }
    setAtmFeeMode(automatic);
  }
  function addFee(payer: FeePayer) {
    const amount = pending
      ? ""
      : remainingMoveFee(sent, received, currency, target, entries);
    setFees([...fees, { id: payer, payer, amount }]);
  }
  function changePending(next: boolean) {
    if (next && automatic && quote.charges?.origin) addFee("origin");
    setPending(next);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || quote.error !== null || saving) return;
    const { total, credit, charges, entries } = quote;
    const common = { source: from, occurredOn: date };
    const details = {
      occurredAt: time.occurredAtFor(date),
      note: note.trim() || null,
      tags: parseTagsInput(tags),
    };
    run(
      prepare((submissionId) => {
        if (atm && credit !== null) {
          const debit = {
            ...common,
            submissionId,
            total,
            chargedCurrency: currency,
            fee: charges.origin || undefined,
          };
          return asExpense
            ? recordWithdrawalExpense({
                ...debit,
                ...details,
                cashAmount: credit,
                cashCurrency: target,
              })
            : recordCashWithdrawal({
                ...debit,
                amount: credit,
                currency: target,
              });
        }
        return recordTransfer({
          ...common,
          ...details,
          submissionId,
          amount: total,
          currency,
          destinationSource: to,
          fees: entries,
          receivedOn: pending ? null : creditedOn,
          ...(!same && credit !== null
            ? { received: { amount: credit, currency: target } }
            : {}),
        });
      }),
      {
        success: atm ? "Withdrawal saved" : "Transfer saved",
        onSuccess: onAdded,
      },
    );
  }
  const fromBalance = balance(from, currency);
  const toBalance = balance(to, target);
  const fromAfter =
    quote.total == null
      ? null
      : roundToScale(fromBalance - quote.total, currency);
  const toAfter =
    quote.credit == null
      ? null
      : roundToScale(toBalance + quote.credit, target);
  return {
    canToggleFees,
    atmFeeMode,
    addFee,
    rate,
    setRate,
    atm,
    from,
    to,
    origins,
    destinations,
    changeOrigin,
    canSwap: !!from && origins.includes(to),
    swap: () => changeRoute(to, from),
    changeDestination: (s: string) => changeRoute(from, s),
    currency,
    target,
    originCodes,
    targetCodes,
    changeCurrency,
    changeTarget,
    sent,
    setSent,
    received,
    setReceived,
    automatic,
    same,
    fees,
    setFees,
    toggleFees,
    asExpense,
    setExpense,
    pending,
    changePending,
    creditedOn,
    setCreditDate,
    note,
    setNote,
    tags,
    setTags,
    time,
    date,
    setDate,
    quote,
    ready,
    saving,
    submit,
    fromKnown,
    toKnown: hasBalance(to, target),
    fromBalance,
    toBalance,
    fromAfter,
    toAfter,
    costs: moveCosts(quote.charges, currency, target),
    below: fromKnown && fromAfter !== null && fromAfter < 0,
  };
}

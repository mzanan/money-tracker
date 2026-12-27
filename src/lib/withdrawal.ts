import {
  amountValidationError,
  feeAmountError,
  formatMoney,
  parseMoneySuffix,
  roundToScale,
} from "@/lib/currency";

export const RATE_DECIMALS = 4;

export interface WithdrawnCash {
  amount: number;
  currency: string;
}

export function cashFromWithdrawalNote(
  note: string | null | undefined,
): WithdrawnCash | null {
  return parseMoneySuffix(note);
}

export function withdrawalLabel(note: string | null | undefined): string {
  const raw = note?.trim() ?? "";
  const separator = raw.lastIndexOf("·");
  const suffix = separator === -1 ? null : raw.slice(separator + 1);
  const stripped =
    suffix !== null && cashFromWithdrawalNote(suffix)
      ? raw.slice(0, separator).trim()
      : raw;
  return stripped || "ATM withdrawal";
}

export function withdrawalNote(
  note: string | null | undefined,
  amount: number,
  currency: string,
): string {
  return `${withdrawalLabel(note)} · ${formatMoney(amount, currency)}`;
}

export interface WithdrawalChargedAmountInput {
  received: number;
  receivedCurrency: string;
  chargedCurrency: string;
  total?: number;
  rate?: number;
  fee?: number;
}

export function withdrawalChargedAmount(
  input: WithdrawalChargedAmountInput,
): number | null {
  const { received, receivedCurrency, chargedCurrency, total, rate, fee } =
    input;
  const feeAmount = fee ?? 0;

  let converted: number;
  if (total !== undefined) {
    converted = roundToScale(total - feeAmount, chargedCurrency);
  } else if (rate !== undefined) {
    converted = roundToScale(received / rate, chargedCurrency);
  } else if (chargedCurrency === receivedCurrency) {
    converted = received;
  } else {
    return null;
  }

  return converted > 0 ? converted : null;
}

export type WithdrawalChargeResult =
  | { ok: true; converted: number; fee: number | undefined }
  | { ok: false; error: string };

export function resolveWithdrawalCharge(
  input: WithdrawalChargedAmountInput,
): WithdrawalChargeResult {
  const { chargedCurrency, total } = input;
  const fee =
    input.fee === undefined
      ? undefined
      : roundToScale(input.fee, chargedCurrency);
  const converted = withdrawalChargedAmount({ ...input, fee });
  if (converted === null) {
    return { ok: false, error: "Charged amount must be greater than the fee" };
  }
  if (fee !== undefined && fee > 0) {
    const withdrawalFeeError = feeAmountError(
      fee,
      chargedCurrency,
      total ?? converted,
    );
    if (withdrawalFeeError) {
      return { ok: false, error: withdrawalFeeError };
    }
  }
  const convertedAmountError = amountValidationError(
    converted,
    chargedCurrency,
  );
  if (convertedAmountError) {
    return { ok: false, error: convertedAmountError };
  }
  if (chargedCurrency === input.receivedCurrency) {
    const gap = roundToScale(converted - input.received, chargedCurrency);
    if (gap < 0) {
      return {
        ok: false,
        error: "The total charged can't be less than the cash received",
      };
    }
    if (gap > 0) {
      return {
        ok: true,
        converted: input.received,
        fee: roundToScale((fee ?? 0) + gap, chargedCurrency),
      };
    }
  }
  return { ok: true, converted, fee };
}

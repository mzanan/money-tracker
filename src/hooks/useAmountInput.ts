"use client";

import { useLayoutEffect, useState } from "react";
import { toast } from "sonner";
import { compatibleAmount, resolveAmountEdit } from "@/lib/amountEntry";
import { useNumberEdit } from "./useNumberEdit";

export function useAmountInput(
  value: string,
  onChange: (raw: string) => void,
  decimals: number,
) {
  const [draft, setDraft] = useState<{
    text: string;
    value: string | null;
    suspended?: string;
    literal?: boolean;
    protectDecimal?: boolean;
  } | null>(null);
  const compatible = compatibleAmount(value, decimals, draft?.suspended);
  const invalidScale = !!value && !compatible;
  const error =
    decimals === 0
      ? "Enter a whole number without separators."
      : `Enter up to ${decimals} decimal places without thousands separators.`;
  if (invalidScale && draft?.suspended !== value) {
    setDraft({ text: value, value: null, suspended: value });
  } else if (!invalidScale && draft && (draft.value ?? "") !== value) {
    setDraft(null);
  }
  useLayoutEffect(() => {
    if (invalidScale) toast.error(error);
    if (compatible !== value) onChange(compatible);
  }, [invalidScale, onChange, error, compatible, value]);

  const invalid = invalidScale || draft?.value === null;
  const { ref, display, readEdit, restoreCaret } = useNumberEdit(
    draft?.text ?? value,
    draft?.literal,
  );

  function handleBlur() {
    if (invalid) toast.error(error);
    else setDraft(null);
  }

  useLayoutEffect(() => {
    ref.current?.setCustomValidity(invalid ? error : "");
  }, [invalid, error, ref]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = readEdit(event, draft?.protectDecimal);
    const typedSeparator = !!draft && !draft.literal && !draft.suspended;
    const edit = resolveAmountEdit(input, decimals, typedSeparator);
    if (edit.value === null && !invalid && input.bulk) toast.error(error);
    if (edit.value === null && (input.bulk || edit.protectDecimal)) {
      setDraft({
        text: event.target.value,
        value: null,
        literal: true,
        protectDecimal: edit.protectDecimal,
      });
      restoreCaret(
        event.target.selectionStart ?? event.target.value.length,
        false,
      );
      onChange("");
      return;
    }
    setDraft(edit.draft);
    restoreCaret(
      edit.cursor,
      !invalid && edit.value === value && edit.draft?.text === draft?.text,
    );
    onChange(edit.value ?? "");
  }

  return { ref, display, handleChange, handleBlur, invalid, error };
}

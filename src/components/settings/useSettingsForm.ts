"use client";

import { useState } from "react";
import { toast } from "sonner";

import { useDeviceTimezone } from "@/hooks/useDeviceTimezone";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings } from "@/hooks/useSettings";
import { currencyOptions } from "@/lib/accountCurrencies";
import { updateSettings } from "@/lib/actions/settings";

export function useSettingsForm() {
  const settings = useSettings();
  const { run, pending } = useServerAction();

  const [selected, setSelected] = useState<string[]>(settings.currencies);
  const [base, setBase] = useState(settings.base_currency);
  const [tz, setTz] = useState(settings.timezone ?? "");

  const [savedBase, setSavedBase] = useState(settings.base_currency);
  if (savedBase !== settings.base_currency) {
    setSavedBase(settings.base_currency);
    setSelected(currencyOptions(selected, [settings.base_currency]));
    setBase(settings.base_currency);
  }

  function toggleCurrency(code: string) {
    const isRemoving = selected.includes(code);
    if (isRemoving && selected.length <= 1) {
      toast.error("You need to keep at least one currency");
      return;
    }
    const next = isRemoving
      ? selected.filter((current) => current !== code)
      : [...selected, code];
    setSelected(next);
    if (next.length === 1) {
      setBase(next[0]);
    } else if (isRemoving && code === base) {
      setBase(next[0] ?? "");
    }
  }

  function save() {
    run(
      () =>
        updateSettings({
          currencies: selected,
          baseCurrency: base,
          timezone: tz.trim() || null,
        }),
      { success: "Settings updated" },
    );
  }

  const dirty =
    JSON.stringify(selected.slice().sort()) !==
      JSON.stringify(settings.currencies.slice().sort()) ||
    base !== settings.base_currency ||
    (tz.trim() || null) !== settings.timezone;

  const deviceTz = useDeviceTimezone();

  return {
    selected,
    base,
    setBase,
    tz,
    setTz,
    toggleCurrency,
    save,
    dirty,
    pending,
    deviceTz,
  };
}

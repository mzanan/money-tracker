"use client";

import { useServerAction } from "@/hooks/useServerAction";
import { useSettings } from "@/hooks/useSettings";
import { updateSettings } from "@/lib/actions/settings";

import { CurrencySelect } from "@/components/ui/currencySelect";

export function BaseCurrencyPicker({ labeled = false }: { labeled?: boolean }) {
  const settings = useSettings();
  const { run, pending } = useServerAction();

  if (settings.currencies.length < 2) return null;

  function changeBase(code: string) {
    if (code === settings.base_currency) return;
    run(() =>
      updateSettings({
        currencies: settings.currencies,
        baseCurrency: code,
        timezone: settings.timezone,
      }),
    );
  }

  const picker = (
    <CurrencySelect
      value={settings.base_currency}
      onValueChange={changeBase}
      currencies={settings.currencies}
      disabled={pending}
      className="w-20"
      ariaLabel="Display currency"
    />
  );
  return labeled ? (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground text-xs">Currency</span>
      {picker}
    </div>
  ) : (
    picker
  );
}

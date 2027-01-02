"use client";

import { CURRENCY_CODES } from "@/lib/constants/currencies";
import { currencyOptions } from "@/lib/accountCurrencies";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings } from "@/hooks/useSettings";
import { updateSettings } from "@/lib/actions/settings";

import { CurrencySelect } from "@/components/ui/currencySelect";

export function BaseCurrencyPicker({ labeled = false }: { labeled?: boolean }) {
  const settings = useSettings();
  const { run, pending } = useServerAction();

  function changeBase(code: string) {
    if (code === settings.base_currency) return;
    run(() =>
      updateSettings({
        currencies: currencyOptions(settings.currencies, [code]),
        baseCurrency: code,
        timezone: settings.timezone,
      }),
    );
  }

  const picker = (
    <CurrencySelect
      value={settings.base_currency}
      onValueChange={changeBase}
      currencies={currencyOptions(settings.currencies, CURRENCY_CODES)}
      disabled={pending}
      className="w-20"
      ariaLabel="Display currency"
    />
  );
  return labeled ? (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground text-xs max-[410px]:sr-only">
        Totals in
      </span>
      {picker}
    </div>
  ) : (
    picker
  );
}

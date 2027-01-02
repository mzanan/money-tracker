"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useMediaQuery } from "@/hooks/useMediaQuery";
import { currencyOptions } from "@/lib/accountCurrencies";
import {
  CURRENCY_CODES,
  DEFAULT_BASE_CURRENCY,
} from "@/lib/constants/currencies";
import { saveOnboarding } from "@/lib/actions/settings";
import { safeAction } from "@/lib/safeAction";

export function useOnboardingForm({
  initialBase = DEFAULT_BASE_CURRENCY,
  currencies = [],
  timezone = null,
}: {
  initialBase?: string;
  currencies?: string[];
  timezone?: string | null;
}) {
  const router = useRouter();
  const [base, setBase] = useState(initialBase);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(0);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const examples = CURRENCY_CODES.filter(
    (code) => code !== base && code.length === 3,
  );
  useEffect(() => {
    if (reduced) return;
    const timer = window.setInterval(() => setIndex((i) => i + 1), 2400);
    return () => window.clearInterval(timer);
  }, [reduced]);
  const example = examples[index % examples.length];
  const previous =
    index > 0 ? examples[(index - 1) % examples.length] : undefined;

  async function handleSubmit() {
    setLoading(true);
    const result = await safeAction(() =>
      saveOnboarding({
        currencies: currencyOptions(currencies, [base]),
        baseCurrency: base,
        timezone,
      }),
    );
    if (!result.ok) {
      setLoading(false);
      toast.error(result.error);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return { example, previous, base, setBase, loading, handleSubmit };
}

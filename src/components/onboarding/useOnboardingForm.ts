"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { DEFAULT_BASE_CURRENCY } from "@/lib/constants/currencies";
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
  async function handleSubmit() {
    setLoading(true);
    const result = await safeAction(() =>
      saveOnboarding({
        currencies: Array.from(new Set([...currencies, base])),
        baseCurrency: base,
        timezone: timezone,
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

  return { base, setBase, loading, handleSubmit };
}

"use client";

import { useEffect, useState } from "react";
import { ArrowRightIcon } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { ThemeToggle } from "@/components/layout/themeToggle";
import { ConfirmProvider } from "@/components/providers/confirmProvider";
import { SignOutButton } from "@/components/settings/signOutButton";
import { Button } from "@/components/ui/button";
import { CurrencySelect } from "@/components/ui/currencySelect";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { CURRENCY_CODES } from "@/lib/constants/currencies";
import { useOnboardingForm } from "./useOnboardingForm";
import { WelcomeWallet } from "./welcomeWallet";

function PaymentExample({ base }: { base: string }) {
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
  return (
    <span className="text-primary relative inline-grid overflow-hidden align-bottom">
      {index > 0 && (
        <span
          key={index - 1}
          className="welcome-currency-out absolute inset-0 motion-reduce:hidden"
        >
          {examples[(index - 1) % examples.length]}.
        </span>
      )}
      <span key={index} className="welcome-currency-in">
        {examples[index % examples.length]}.
      </span>
    </span>
  );
}

export function OnboardingForm(props: {
  initialBase?: string;
  currencies?: string[];
  timezone?: string | null;
}) {
  const { base, setBase, loading, handleSubmit } = useOnboardingForm(props);
  return (
    <ConfirmProvider>
      <div className="bg-app-glow flex min-h-dvh flex-col">
        <header className="h-header mx-auto flex w-full max-w-6xl items-center justify-between px-4 lg:px-10">
          <Brand href="/onboarding" />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <SignOutButton />
          </div>
        </header>
        <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-5 py-5 lg:px-10">
          <div className="grid w-full items-center gap-5 lg:grid-cols-2 lg:gap-12">
            <div className="money-scene relative mx-auto w-full max-w-lg">
              <WelcomeWallet />
            </div>
            <div className="mx-auto grid w-full max-w-md min-w-0 gap-5 lg:gap-7">
              <div className="grid gap-3">
                <p className="text-primary text-sm font-semibold">
                  Welcome to Money
                </p>
                <h1 className="text-[clamp(2rem,min(10vw,6svh),3.5rem)] leading-[1.06] font-bold tracking-tighter">
                  <span className="sr-only">
                    Spend in any currency. Track in {base}.
                  </span>
                  <span aria-hidden="true">
                    Spend in <PaymentExample base={base} />
                    <br />
                    Track in <span className="text-chart-2">{base}.</span>
                  </span>
                </h1>
                <p className="text-muted-foreground text-pretty lg:text-lg">
                  Choose the currency you paid in when you add an expense. You
                  can change how you see your totals anytime.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label htmlFor="totals" className="text-sm font-medium">
                  Show totals in
                </label>
                <CurrencySelect
                  id="totals"
                  currencies={CURRENCY_CODES}
                  value={base}
                  onValueChange={setBase}
                  disabled={loading}
                />
              </div>
              <Button
                size="xl"
                className="h-13"
                disabled={loading}
                onClick={handleSubmit}
              >
                Get started <ArrowRightIcon />
              </Button>
            </div>
          </div>
        </main>
      </div>
    </ConfirmProvider>
  );
}

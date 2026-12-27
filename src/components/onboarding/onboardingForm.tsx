"use client";

import {
  ArrowRightIcon,
  CheckIcon,
  Loader2Icon,
  PlusIcon,
  XIcon,
} from "lucide-react";

import { AccountSelect } from "@/components/transactions/accountSelect";
import { HeroAmountField } from "@/components/transactions/heroAmountField";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableCurrencySelect } from "@/components/ui/searchableCurrencySelect";
import { Surface } from "@/components/ui/surface";

import { CURRENCY_CODES } from "@/lib/constants/currencies";

import { useOnboardingForm } from "./useOnboardingForm";
import { WelcomeWallet } from "./welcomeWallet";

export function OnboardingForm({
  sources,
  initialSource,
}: {
  sources: string[];
  initialSource: string;
}) {
  const {
    source,
    setSource,
    setCurrency,
    amountCleared,
    setAmount,
    totalsCurrency,
    setTotalsCurrency,
    expense,
    account,
    busy,
    skip,
    options,
  } = useOnboardingForm(initialSource, sources);

  return (
    <section className="mx-auto grid max-w-5xl items-center gap-4 py-2 sm:gap-6 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-2 lg:gap-12 xl:gap-20">
      <div className="grid justify-items-center gap-1 text-center lg:justify-items-start lg:gap-5 lg:text-left">
        <WelcomeWallet />
        <div className="grid gap-1.5 lg:gap-4">
          <p className="text-primary text-sm font-semibold">Welcome to Money</p>
          <Heading
            as="h1"
            size="display"
            className="text-3xl leading-none tracking-tighter sm:text-5xl xl:text-6xl"
          >
            What did you spend today?
          </Heading>
          <p className="text-muted-foreground mx-auto max-w-sm text-sm text-balance sm:text-base lg:mx-0 lg:text-lg">
            Add one purchase to start tracking your monthly spending.
          </p>
        </div>
      </div>
      <Surface padding="none" className="min-w-0 p-4 sm:p-6 lg:p-8">
        <form onSubmit={expense.handleSubmit}>
          <fieldset className="grid min-w-0 gap-3 lg:gap-5" disabled={busy}>
            <div className="grid gap-2">
              <Label htmlFor="first-amount">Amount</Label>
              <HeroAmountField
                id="first-amount"
                value={expense.amount}
                onChange={setAmount}
                currency={expense.currency}
                currencies={expense.currencies}
                onCurrencyChange={setCurrency}
                CurrencyControl={SearchableCurrencySelect}
              />
              {amountCleared && (
                <p role="status" className="text-muted-foreground text-sm">
                  {expense.currency} uses fewer decimal places. Enter a new
                  amount.
                </p>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="first-description">
                Description{" "}
                <span className="text-muted-foreground font-normal">
                  Optional
                </span>
              </Label>
              <Input
                id="first-description"
                variant="filled"
                className="h-11"
                autoComplete="off"
                value={expense.description}
                maxLength={120}
                placeholder="Coffee, groceries, bus fare…"
                onChange={(event) => expense.setDescription(event.target.value)}
              />
            </div>
            <div className="grid min-w-0 gap-2">
              <div className="flex items-center justify-between gap-1">
                <Label htmlFor="first-account">
                  {account.edit.editing ? "New account" : "Paid from"}
                </Label>
                {!account.edit.editing && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="px-0"
                    onClick={() => account.edit.start("")}
                  >
                    <PlusIcon /> Add account
                  </Button>
                )}
              </div>
              {account.edit.editing ? (
                <div className="flex items-center gap-1">
                  <Input
                    id="first-account"
                    variant="filled"
                    placeholder="Account name"
                    {...account.edit.inputProps}
                  />
                  <Button
                    type="button"
                    size="icon-lg"
                    aria-label="Create account"
                    disabled={!account.edit.value.trim()}
                    onClick={account.edit.submit}
                  >
                    <CheckIcon />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    aria-label="Cancel account"
                    onClick={account.edit.cancel}
                  >
                    <XIcon />
                  </Button>
                </div>
              ) : (
                <AccountSelect
                  id="first-account"
                  variant="filled"
                  sources={options}
                  value={source}
                  onValueChange={setSource}
                />
              )}
            </div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="first-totals">Show my totals in</Label>
              <SearchableCurrencySelect
                id="first-totals"
                currencies={CURRENCY_CODES}
                value={totalsCurrency}
                onValueChange={setTotalsCurrency}
                variant="filled"
                className="w-24 shrink-0"
              />
            </div>
            <div className="grid gap-1 pt-1 max-lg:*:scroll-mb-[calc(var(--spacing-bottom-nav)+1.5rem)] lg:gap-2">
              <Button
                type="submit"
                size="xl"
                disabled={expense.submitDisabled || account.edit.editing}
              >
                Save expense{" "}
                {expense.pending ? (
                  <Loader2Icon className="animate-spin" />
                ) : (
                  <ArrowRightIcon />
                )}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="ghost"
                className="text-muted-foreground"
                disabled={account.edit.editing}
                onClick={skip}
              >
                Skip
              </Button>
            </div>
          </fieldset>
        </form>
      </Surface>
    </section>
  );
}

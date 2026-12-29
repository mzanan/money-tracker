"use client";

import { Loader2Icon } from "lucide-react";

import { submitWithAmounts } from "@/components/ui/submitWithAmounts";
import { Button } from "@/components/ui/button";
import { StepShell } from "@/components/ui/stepShell";

import { TransactionFormFields } from "./transactionFormFields";
import {
  useTransactionForm,
  type EditActions,
  type TransactionSeed,
} from "./useTransactionForm";

export function TransactionFormStep({
  seed,
  txId,
  locked,
  actions,
  title,
  description,
  submitLabel,
  successMessage,
  onCreated,
  onBack,
}: {
  seed: TransactionSeed;
  txId?: string;
  locked?: boolean;
  actions?: EditActions;
  title: string;
  description: string;
  submitLabel: string;
  successMessage?: string;
  onCreated?: (id: string) => void;
  onBack: () => void;
}) {
  const form = useTransactionForm({
    seed,
    txId,
    kindLocked: locked,
    actions,
    open: true,
    onOpenChange: (open) => {
      if (!open) onBack();
    },
    successMessage,
    onCreated,
  });

  return (
    <StepShell
      title={title}
      description={description}
      onBack={onBack}
      footer={
        <>
          <Button variant="ghost" onClick={onBack}>
            Cancel
          </Button>
          <Button
            onClick={submitWithAmounts(form.submit)}
            disabled={form.pending || !form.canSubmit}
          >
            {form.pending && <Loader2Icon className="animate-spin" />}
            {submitLabel}
          </Button>
        </>
      }
    >
      <TransactionFormFields form={form} txId={txId} locked={locked} />
    </StepShell>
  );
}

"use client";

import { Loader2Icon, PlusIcon } from "lucide-react";

import { useAddAccount } from "@/hooks/useAddAccount";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AddAccountCard({
  onAdded,
}: {
  onAdded: (source: string) => void;
}) {
  const { edit, pending } = useAddAccount(onAdded);

  return (
    <div className="rounded-account-card border-border flex w-36 shrink-0 snap-start items-center justify-center border border-dashed p-3 lg:w-44">
      {edit.editing ? (
        <Input
          {...edit.inputProps}
          onBlur={edit.cancel}
          placeholder="Account name"
          aria-label="Account name"
          className="text-sm"
        />
      ) : (
        <Button
          variant="ghost"
          size="xl"
          aria-label="Add account"
          onClick={() => edit.start("")}
          disabled={pending}
          className="text-muted-foreground"
        >
          {pending ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
          Account
        </Button>
      )}
    </div>
  );
}

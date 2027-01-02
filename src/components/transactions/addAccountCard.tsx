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
    <div className="ml-auto min-w-0 shrink-0">
      {edit.editing ? (
        <Input
          {...edit.inputProps}
          onBlur={edit.cancel}
          placeholder="Account name"
          aria-label="Account name"
          className="w-40 text-base"
        />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          aria-label="Add account"
          onClick={() => edit.start("")}
          disabled={pending}
          className="text-muted-foreground"
        >
          {pending ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
          Add account
        </Button>
      )}
    </div>
  );
}

"use client";

import { Loader2Icon, PlusIcon } from "lucide-react";
import { useAddAccount } from "@/hooks/useAddAccount";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AddAccountCard({
  onAdded,
  first = false,
}: {
  onAdded: (source: string) => void;
  first?: boolean;
}) {
  const { edit, pending } = useAddAccount(onAdded);
  if (edit.editing)
    return (
      <div className="order-last grid min-w-0 basis-full gap-2 p-2">
        <Input
          {...edit.inputProps}
          placeholder="Account name"
          aria-label="Account name"
          maxLength={32}
        />
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={edit.cancel}>
            Cancel
          </Button>
          <Button disabled={!edit.value.trim()} onClick={edit.submit}>
            Add account
          </Button>
        </div>
      </div>
    );
  return (
    <Button
      variant="ghost"
      disabled={pending}
      onClick={() => edit.start("")}
      className={
        first
          ? "text-primary mx-2 h-auto justify-start gap-3 border-t py-3 text-left whitespace-normal"
          : "text-muted-foreground h-11 justify-self-center px-1"
      }
    >
      {pending ? <Loader2Icon className="animate-spin" /> : <PlusIcon />}
      {first ? (
        <span>
          Add a bank account
          <small className="text-muted-foreground block text-xs font-normal">
            For transfers and cash withdrawals
          </small>
        </span>
      ) : (
        "Add account"
      )}
    </Button>
  );
}

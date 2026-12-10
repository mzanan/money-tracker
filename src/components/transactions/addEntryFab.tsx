"use client";

import { PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AddEntryFab({
  hidden,
  onClick,
}: {
  hidden: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      size="fab"
      aria-label="Add transaction"
      aria-hidden={hidden}
      tabIndex={hidden ? -1 : undefined}
      onClick={onClick}
      className={cn(
        "bottom-fab shadow-float fixed right-5 z-40 transition-[opacity,scale] duration-500 ease-(--ease-soft) lg:hidden",
        hidden && "pointer-events-none scale-75 opacity-0",
      )}
    >
      <PlusIcon />
    </Button>
  );
}

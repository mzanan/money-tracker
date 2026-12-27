import { CircleCheckIcon } from "lucide-react";
import { useEffect, useRef } from "react";

import { OpeningBalanceDialog } from "@/components/settings/openingBalanceDialog";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { Surface } from "@/components/ui/surface";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useDialogState } from "@/hooks/useDialogState";
import { resolveSourceLabel } from "@/lib/constants/sources";
import type { firstPurchase } from "@/lib/firstPurchase";
import { useUiStore } from "@/stores/uiStore";

export function FirstPurchaseGuide({
  source,
  currency,
}: Extract<ReturnType<typeof firstPurchase>, { stage: "spent" }>) {
  const labels = useAccountLabels();
  const label = resolveSourceLabel(source, labels);
  const dialog = useDialogState((callback) => callback());
  const card = useRef<HTMLDivElement>(null);
  const setFirstExpenseId = useUiStore((state) => state.setFirstExpenseId);

  useEffect(() => {
    if (dialog.mounted) return;
    card.current?.scrollIntoView({ block: "nearest" });
    function outside(event: MouseEvent) {
      if (event.target instanceof Node && !card.current?.contains(event.target))
        setFirstExpenseId(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setFirstExpenseId(null);
    }
    document.addEventListener("click", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [dialog.mounted, setFirstExpenseId]);

  if (dialog.mounted) {
    return (
      <OpeningBalanceDialog
        source={source}
        label={label}
        declared={[currency]}
        openings={undefined}
        open={dialog.open}
        onOpenChange={(open) => {
          dialog.setOpen(open);
          if (!open) setFirstExpenseId(null);
        }}
      />
    );
  }

  return (
    <Surface
      ref={card}
      role="region"
      aria-labelledby="first-purchase-title"
      className="ring-primary/70 motion-safe:animate-in motion-safe:fade-in relative z-20 -order-2 grid scroll-my-24 gap-3 wrap-anywhere shadow-[0_0_0_100vmax] ring-2 shadow-black/45 motion-safe:duration-300"
    >
      <p
        role="status"
        className="text-primary flex items-center gap-2 text-sm font-semibold"
      >
        <CircleCheckIcon className="size-5" /> First purchase recorded
      </p>
      <div className="grid gap-1.5">
        <Heading id="first-purchase-title">See what’s left in {label}</Heading>
        <p className="text-muted-foreground text-sm">
          Enter how much you had in {currency} just before this purchase. You
          can also do this later in Settings.
        </p>
      </div>
      <div className="grid gap-1">
        <Button size="xl" onClick={dialog.openNow}>
          Add opening balance
        </Button>
        <Button
          variant="ghost"
          size="lg"
          onClick={() => setFirstExpenseId(null)}
        >
          Not now
        </Button>
      </div>
    </Surface>
  );
}

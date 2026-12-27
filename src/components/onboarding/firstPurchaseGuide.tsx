import { CircleCheckIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { OpeningBalanceDialog } from "@/components/settings/openingBalanceDialog";
import { Button } from "@/components/ui/button";
import { Heading } from "@/components/ui/heading";
import { Surface } from "@/components/ui/surface";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { cn } from "@/lib/utils";
import { resolveSourceLabel } from "@/lib/constants/sources";
import type { firstPurchase } from "@/lib/firstPurchase";
import { useUiStore } from "@/stores/uiStore";

export function FirstPurchaseGuide({
  source,
  currency,
}: Extract<ReturnType<typeof firstPurchase>, { stage: "spent" }>) {
  const labels = useAccountLabels();
  const label = resolveSourceLabel(source, labels);
  const [open, setOpen] = useState(false);
  const spotlight = useUiStore((state) => state.spotlight);
  const dimSpotlight = useUiStore((state) => state.dimSpotlight);
  const card = useRef<HTMLDivElement>(null);
  const setFirstExpenseId = useUiStore((state) => state.setFirstExpenseId);

  useEffect(() => {
    if (!spotlight) return;
    card.current?.scrollIntoView({ block: "nearest" });
    function outside(event: MouseEvent) {
      if (event.target instanceof Node && !card.current?.contains(event.target))
        dimSpotlight();
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") dimSpotlight();
    }
    document.addEventListener("click", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("click", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [spotlight, dimSpotlight]);

  return (
    <>
      <OpeningBalanceDialog
        source={source}
        label={label}
        declared={[currency]}
        openings={undefined}
        open={open}
        onOpenChange={setOpen}
        onSaved={() => setFirstExpenseId(null)}
      />
      <Surface
        ref={card}
        role="region"
        aria-labelledby="first-purchase-title"
        className={cn(
          "motion-safe:animate-in motion-safe:fade-in -order-2 grid scroll-my-24 gap-3 wrap-anywhere motion-safe:duration-300",
          spotlight &&
            "ring-primary/70 relative z-20 shadow-[0_0_0_100vmax] ring-2 shadow-black/45",
        )}
      >
        <p
          role="status"
          className="text-primary flex items-center gap-2 text-sm font-semibold"
        >
          <CircleCheckIcon className="size-5" /> First purchase recorded
        </p>
        <div className="grid gap-1.5">
          <Heading id="first-purchase-title">
            See what’s left in {label}
          </Heading>
          <p className="text-muted-foreground text-sm">
            Enter how much you had in {currency} just before this purchase. You
            can also do this later in Settings.
          </p>
        </div>
        <div className="grid gap-1">
          <Button
            size="xl"
            onClick={() => {
              dimSpotlight();
              setOpen(true);
            }}
          >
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
    </>
  );
}

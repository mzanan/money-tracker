import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function TabStripArrow({
  direction,
  visible,
  onClick,
}: {
  direction: "back" | "forward";
  visible: boolean;
  onClick: () => void;
}) {
  const back = direction === "back";
  const Icon = back ? ChevronLeftIcon : ChevronRightIcon;

  return (
    <div
      className={cn(
        "from-background pointer-fine:via-background pointer-events-none absolute inset-y-0 w-8 items-center to-transparent pointer-fine:w-auto",
        back
          ? "left-0 bg-linear-to-r pointer-fine:pr-6"
          : "right-0 bg-linear-to-l pointer-fine:pl-6",
        visible ? "flex" : "hidden",
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        tabIndex={-1}
        aria-label={back ? "Scroll accounts left" : "Scroll accounts right"}
        onClick={onClick}
        className="text-muted-foreground pointer-events-auto hidden pointer-fine:inline-flex"
      >
        <Icon />
      </Button>
    </div>
  );
}

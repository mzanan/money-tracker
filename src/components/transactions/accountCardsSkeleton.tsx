import { Skeleton } from "@/components/ui/skeleton";
import {
  ACCOUNT_CARD_PADDING,
  ACCOUNT_CARD_SIZE,
  ACCOUNT_CARD_WIDTH,
} from "@/lib/constants/accountCards";
import { cn } from "@/lib/utils";

const CARD_COUNT = 5;

export function AccountCardsSkeleton() {
  return (
    <div aria-hidden>
      <div className="-mx-4 overflow-hidden sm:-mx-1.5">
        <div className="flex gap-3 px-4 py-2 sm:px-1.5">
          {Array.from({ length: CARD_COUNT }, (_, i) => (
            <div
              key={i}
              className={cn(
                ACCOUNT_CARD_SIZE,
                i === 0
                  ? ACCOUNT_CARD_WIDTH.featured
                  : cn(ACCOUNT_CARD_WIDTH.default, "scale-[0.97]"),
                ACCOUNT_CARD_PADDING,
                "surface-card flex flex-col justify-between shadow-none",
              )}
            >
              <Skeleton className="h-4 w-24" />
              <div className="grid gap-2">
                <Skeleton className="h-7 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex justify-center gap-1.5 lg:hidden">
        <Skeleton className="h-1.5 w-5 rounded-full" />
        {Array.from({ length: CARD_COUNT - 1 }, (_, i) => (
          <Skeleton key={i} className="size-1.5 rounded-full" />
        ))}
      </div>
    </div>
  );
}

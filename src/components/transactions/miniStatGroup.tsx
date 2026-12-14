import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function MiniStatGroup({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("@container", className)}>
      <div className="grid grid-cols-1 gap-1 @lg:grid-cols-2 @lg:gap-0">
        {children}
      </div>
    </div>
  );
}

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
      <div className="divide-border grid grid-cols-1 gap-1 @[17rem]:grid-cols-2 @[17rem]:gap-0 @[17rem]:divide-x @[17rem]:*:not-first:pl-3 @[17rem]:*:not-last:pr-3">
        {children}
      </div>
    </div>
  );
}

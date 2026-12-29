import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TableBody } from "./table";

export function StripedRows({
  table = false,
  children,
  className,
}: {
  table?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const Container = table ? TableBody : "ul";
  return (
    <Container
      className={cn(
        "divide-border [&>*:nth-child(even)]:bg-foreground/[0.035] divide-y",
        table ? "[&_tr]:border-t-0 [&_tr:first-child]:border-t" : "[&>li]:px-2",
        className,
      )}
    >
      {children}
    </Container>
  );
}

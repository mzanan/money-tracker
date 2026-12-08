import type { ReactNode } from "react";

export function AmountWithCode({
  amount,
  code,
}: {
  amount: ReactNode;
  code: string;
}) {
  return (
    <>
      {amount}{" "}
      <span className="text-muted-foreground tracking-normal">{code}</span>
    </>
  );
}

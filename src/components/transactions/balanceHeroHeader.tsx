import type { ReactNode } from "react";

export function BalanceHeroHeader({
  tabs,
  today,
  nav,
}: {
  tabs: ReactNode;
  today?: ReactNode;
  nav: ReactNode;
}) {
  return (
    <div className="@container mb-4 lg:mb-6">
      <div className="@hero-nav:flex-row @hero-nav:items-center @hero-nav:justify-between flex flex-col gap-2">
        {tabs}
        <div className="@hero-nav:flex @hero-nav:gap-1 grid grid-cols-[1fr_auto_1fr] items-center">
          <div className="@hero-nav:empty:hidden flex justify-self-start">
            {today}
          </div>
          {nav}
        </div>
      </div>
    </div>
  );
}

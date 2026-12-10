"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { isActivePath } from "@/lib/nav";
import { cn } from "@/lib/utils";

import { NAV_ITEMS, navLinkTextClass } from "./navItems";

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      data-slot="bottom-nav"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:hidden"
    >
      <div className="bg-background/80 shadow-float ring-border/70 pointer-events-auto mx-auto flex h-16 max-w-xs items-stretch justify-around rounded-full p-1.5 ring-1 backdrop-blur-xl">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <Link
              key={label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "text-micro flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full font-medium transition-colors duration-300",
                active && "bg-muted",
                navLinkTextClass(active),
              )}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

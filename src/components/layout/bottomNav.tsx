"use client";

import { ImageUpIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { isActivePath } from "@/lib/nav";
import { cn } from "@/lib/utils";

import { NAV_ITEMS, navLinkTextClass, type NavItem } from "./navItems";

const itemClass =
  "text-micro flex flex-col items-center justify-center gap-0.5 rounded-full font-medium transition-colors duration-300";

export type MobileAction = "add" | "scan";

export function BottomNav({
  onAction,
}: {
  onAction: (action: MobileAction) => void;
}) {
  const pathname = usePathname();
  const [homeItem, dashboard, settings] = NAV_ITEMS;

  function link({ href, label, icon: Icon }: NavItem) {
    const active = isActivePath(pathname, href);
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          itemClass,
          active && "bg-muted",
          navLinkTextClass(active),
        )}
      >
        <Icon className="size-5" />
        {label}
      </Link>
    );
  }

  return (
    <nav
      aria-label="Primary"
      data-slot="bottom-nav"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] lg:hidden"
    >
      <div className="bg-background/80 shadow-float ring-border/70 pointer-events-auto mx-auto grid h-16 max-w-sm grid-cols-[0.9fr_1.1fr_3.5rem_1fr_1fr] rounded-full p-1.5 ring-1 backdrop-blur-xl">
        {link(homeItem)}
        {link(dashboard)}
        <button
          type="button"
          onClick={() => onAction("add")}
          aria-label="Add transaction"
          aria-haspopup="dialog"
          className="bg-primary text-primary-foreground grid size-12 place-items-center place-self-center rounded-full active:scale-95 motion-safe:transition-transform"
        >
          <PlusIcon className="size-6" />
        </button>
        <button
          type="button"
          onClick={() => onAction("scan")}
          aria-haspopup="dialog"
          className={cn(itemClass, navLinkTextClass(false))}
        >
          <ImageUpIcon className="size-5" />
          Scan
        </button>
        {link(settings)}
      </div>
    </nav>
  );
}

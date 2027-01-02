"use client";

import { useSelection } from "@/hooks/useSelection";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { AccountMetadataProvider } from "@/components/providers/accountMetadataProvider";
import { AddEntryPanel } from "@/components/transactions/addEntryPanel";
import { DashboardPanel } from "@/components/transactions/dashboardPanel";
import { ImportFromImage } from "@/components/transactions/importFromImage";
import { LoadingText } from "@/components/ui/loadingText";
import { useAccountLabels } from "@/hooks/useAccountLabels";
import { useMonthQuery } from "@/hooks/useMonthly";
import { useSettings, useToday } from "@/hooks/useSettings";
import { heldSourceSet } from "@/lib/accountPurpose";
import {
  addableSources,
  homeHiddenSources,
  tabSourcesFrom,
} from "@/lib/constants/sources";
import { PANEL_PARAM } from "@/lib/constants/reminders";
import { isActivePath } from "@/lib/nav";

import { BottomNav, type MobileAction } from "./bottomNav";
import { ErrorFallback } from "./errorFallback";

export function MobileNavigation() {
  const pathname = usePathname();
  const { txSelectMode } = useSelection();
  if (txSelectMode) return null;
  if (isActivePath(pathname, "/") || pathname.startsWith("/month/")) {
    return (
      <BottomNav
        onAction={(action) => {
          const url = new URL(window.location.href);
          url.searchParams.set(PANEL_PARAM, action);
          window.history.replaceState(null, "", url);
        }}
      />
    );
  }
  return <PageNavigation key={pathname} />;
}

function PageNavigation() {
  const [action, setAction] = useState<MobileAction | null>(null);
  const settings = useSettings();
  const month = useToday().slice(0, 7);
  const { data, error, refetch } = useMonthQuery(
    month,
    true,
    action === "add" || (action === "scan" && settings.hasAiKey),
  );
  const close = () => setAction(null);
  const labels = useAccountLabels();
  const openAdd = action === "add";
  const hidden = homeHiddenSources(
    settings.archived_sources ?? [],
    heldSourceSet(data?.accountMetadata.held ?? {}),
  );

  return (
    <>
      <BottomNav onAction={setAction} />
      <DashboardPanel
        panelKey="add"
        title="Add transaction"
        open={openAdd}
        onClose={close}
      >
        {data ? (
          <AccountMetadataProvider value={data.accountMetadata}>
            <AddEntryPanel
              ledger={data}
              initialEntryType="expense"
              selectedSource={settings.default_source ?? "all"}
              recentTags={data.recentTags ?? []}
              addSources={addableSources(data.sources, hidden)}
              onAdded={close}
            />
          </AccountMetadataProvider>
        ) : error ? (
          <ErrorFallback error={error} retry={() => void refetch()} />
        ) : (
          <LoadingText>Loading accounts…</LoadingText>
        )}
      </DashboardPanel>
      <ImportFromImage
        existingSources={tabSourcesFrom(data?.sources ?? Object.keys(labels))}
        mobile={{ open: action === "scan", onOpenChange: close }}
      />
    </>
  );
}

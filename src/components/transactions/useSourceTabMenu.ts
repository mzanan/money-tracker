"use client";

import { useRouter } from "next/navigation";

import { useDeferredMenuAction } from "@/hooks/useDeferredMenuAction";
import { useServerAction } from "@/hooks/useServerAction";
import { useSettings } from "@/hooks/useSettings";
import { setDefaultSource, setSourceArchived } from "@/lib/actions/settings";
import { settingsHref } from "@/lib/settingsNav";

export function useSourceTabMenu(
  source: string,
  cashActions?: { onWithdraw?: () => void; onExchange: () => void },
) {
  const settings = useSettings();
  const { run, pending } = useServerAction();
  const runAfterMenuClose = useDeferredMenuAction();
  const router = useRouter();

  const onWithdraw = cashActions?.onWithdraw;
  const onExchange = cashActions?.onExchange;
  const isDefault = (settings.default_source ?? "all") === source;

  function setDefault(next: string) {
    runAfterMenuClose(() =>
      run(() => setDefaultSource(next), {
        success: "Default account updated",
      }),
    );
  }

  function archive() {
    runAfterMenuClose(() =>
      run(() => setSourceArchived(source, true), {
        success: "Account archived",
      }),
    );
  }

  return {
    runAfterMenuClose,
    isDefault,
    makeDefault: () => setDefault(source),
    clearDefault: () => setDefault("all"),
    archive,
    pending,
    openWithdraw: onWithdraw ? () => runAfterMenuClose(onWithdraw) : undefined,
    openExchange: onExchange ? () => runAfterMenuClose(onExchange) : undefined,
    openReimport: () =>
      runAfterMenuClose(() => router.push(settingsHref("accounts"))),
  };
}

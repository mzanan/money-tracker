"use client";
import { ledgerChanged } from "@/lib/monthlyClient";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { autoSyncIntegrations } from "@/lib/actions/integrations";
import { AUTO_SYNC_MIN_INTERVAL_MS } from "@/lib/constants/sync";

export function AutoSync() {
  const router = useRouter();
  const lastRunRef = useRef(0);
  const inFlightRef = useRef(false);

  useEffect(() => {
    async function run() {
      if (inFlightRef.current) return;
      if (Date.now() - lastRunRef.current < AUTO_SYNC_MIN_INTERVAL_MS) return;
      inFlightRef.current = true;
      lastRunRef.current = Date.now();
      try {
        const result = await autoSyncIntegrations();
        if (result.ok && result.data && result.data.imported > 0) {
          const { imported } = result.data;
          toast.success(
            `Auto-synced ${imported} ${imported === 1 ? "transaction" : "transactions"}`,
          );
          ledgerChanged();
          router.refresh();
        }
      } finally {
        inFlightRef.current = false;
      }
    }

    function onVisible() {
      if (document.visibilityState === "visible") void run();
    }

    void run();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  return null;
}

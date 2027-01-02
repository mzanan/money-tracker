import { QueryClient, type QueryFilters } from "@tanstack/react-query";

import { writeExpenseDraft } from "./expenseDraft";

export function createLedgerClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: "offlineFirst",
        staleTime: 60000,
        retry: false,
        refetchOnWindowFocus: false,
      },
    },
  });
}

const channelName = "money-tracker-session";
export const ledgerKey = ["monthly"] as const;
const pageReads: QueryFilters = {
  queryKey: ledgerKey,
  predicate: (query) => query.meta?.background !== true,
};

export function signedOut() {
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(channelName);
  channel.postMessage("logout");
  channel.close();
}
export function ledgerChanged() {
  window.dispatchEvent(new Event("ledger-change"));
}
export function leaveSession() {
  window.dispatchEvent(new Event("ledger-close"));
}

export function connectSession(
  client: QueryClient,
  close: () => void,
  session?: string,
  onVerification?: (result: "verified" | Error) => void,
) {
  const controller = new AbortController();
  const { signal } = controller;
  let verification: AbortController | undefined;
  const channel =
    typeof BroadcastChannel === "undefined"
      ? null
      : new BroadcastChannel(channelName);
  function invalidate() {
    if (controller.signal.aborted) return;
    if (
      !client.isFetching(pageReads) &&
      !client.getQueryCache().findAll({ ...pageReads, type: "active" }).length
    )
      verify();
    void client.cancelQueries({ queryKey: ledgerKey });
    client.removeQueries({ queryKey: ledgerKey, type: "inactive" });
    void client.invalidateQueries({ queryKey: ledgerKey });
  }
  function announce() {
    if (controller.signal.aborted) return;
    invalidate();
    channel?.postMessage("invalidate");
  }
  function disconnect() {
    if (signal.aborted) return;
    controller.abort();
    verification?.abort();
    clearTimeout(focusTimer);
    channel?.close();
  }
  function clear() {
    disconnect();
    client.clear();
    close();
  }
  function endSession() {
    if (session) writeExpenseDraft(session);
    clear();
  }
  function expire() {
    if (controller.signal.aborted) return;
    endSession();
    window.location.replace("/");
  }
  async function verify() {
    if (!session || controller.signal.aborted) return;
    verification?.abort();
    verification = new AbortController();
    const { signal } = verification;
    try {
      await readLedger(session, { kind: "session" }, signal);
      if (!signal.aborted) onVerification?.("verified");
    } catch (error) {
      if (!signal.aborted)
        onVerification?.(
          error instanceof Error
            ? error
            : new Error("Session verification failed"),
        );
    }
  }
  if (channel)
    channel.onmessage = ({ data }) => {
      if (data === "verify") verify();
      if (data === "logout") expire();
      if (data === "invalidate") invalidate();
    };
  function restore(event: PageTransitionEvent) {
    if (!event.persisted) return;
    clear();
    window.location.replace("/");
  }
  let focusTimer: ReturnType<typeof setTimeout> | undefined;
  function onFocus() {
    clearTimeout(focusTimer);
    focusTimer = setTimeout(invalidate, 40);
  }
  function visible() {
    if (document.visibilityState === "visible") onFocus();
  }
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", visible, { signal });
  window.addEventListener("pageshow", restore, { signal });
  window.addEventListener("ledger-change", announce, { signal });
  window.addEventListener("ledger-close", endSession, { signal });
  window.addEventListener("ledger-expired", expire, { signal });
  window.addEventListener("focus", onFocus, { signal });
  if (session) channel?.postMessage("verify");
  void verify();
  return disconnect;
}

export async function readLedger<T>(
  session: string,
  body: object,
  signal: AbortSignal,
): Promise<T> {
  const result = await fetch("/api/ledger", {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      "X-Ledger-Session": session,
    },
    body: JSON.stringify(body),
    signal,
  });
  signal.throwIfAborted();
  if (result.status === 401 || result.status === 409)
    window.dispatchEvent(new Event("ledger-expired"));
  if (!result.ok) throw new Error("Could not load ledger");
  const data = await result.json();
  signal.throwIfAborted();
  return data;
}

export function monthKey(session: string, month: string, home: boolean) {
  return [...ledgerKey, session, "month", month, home] as const;
}

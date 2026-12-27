"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext } from "react";

import { ErrorFallback } from "@/components/layout/errorFallback";
import { Spinner } from "@/components/ui/spinner";
import { SelectionProvider } from "@/hooks/useSelection";
import { UiStoreProvider } from "@/stores/uiStore";

import { useLedgerSessionState } from "./useLedgerSessionState";

const Session = createContext("");

export function useLedgerSession() {
  return useContext(Session);
}

export function LedgerSession({
  userId,
  session,
  expires,
  children,
}: {
  userId: string;
  session: string;
  expires: number;
  children: React.ReactNode;
}) {
  const { client, ui, state } = useLedgerSessionState(session, expires, userId);
  if (state === "checking") return <Spinner className="m-auto" />;
  if (state instanceof Error)
    return (
      <ErrorFallback error={state} retry={() => window.location.reload()} />
    );
  if (state === "closed") return null;
  return (
    <Session.Provider value={session}>
      <QueryClientProvider client={client}>
        <UiStoreProvider value={ui}>
          <SelectionProvider>{children}</SelectionProvider>
        </UiStoreProvider>
      </QueryClientProvider>
    </Session.Provider>
  );
}

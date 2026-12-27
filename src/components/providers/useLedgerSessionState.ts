"use client";

import { useEffect, useRef, useState } from "react";

import { connectSession, createLedgerClient } from "@/lib/monthlyClient";
import { createUiStore } from "@/stores/uiStore";

type SessionState = "checking" | "verified" | "closed" | Error;

export function useLedgerSessionState(
  session: string,
  expires: number,
  userId: string,
) {
  const [client] = useState(createLedgerClient);
  const [ui] = useState(() => createUiStore(userId));
  const [state, setState] = useState<SessionState>("checking");
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const disconnect = connectSession(
      client,
      () => setState("closed"),
      session,
      setState,
    );
    return () => {
      disconnect();
      mounted.current = false;
      queueMicrotask(() => {
        if (!mounted.current) client.clear();
      });
    };
  }, [client, session]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      const remaining = expires - Date.now();
      if (remaining <= 0) window.dispatchEvent(new Event("ledger-expired"));
      else timer = setTimeout(check, Math.min(remaining, 2147483647));
    }
    check();
    return () => clearTimeout(timer);
  }, [expires]);
  return { client, ui, state };
}

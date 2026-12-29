"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import {
  createNumberDisplay,
  numberFormatPreference,
  type NumberFormat,
} from "@/lib/numberFormat";
import { NUMBER_FORMAT_COOKIE, preferenceCookie } from "@/lib/preferences";

function subscribe(callback: () => void) {
  window.addEventListener("languagechange", callback);
  return () => window.removeEventListener("languagechange", callback);
}

type NumberFormatValue = ReturnType<typeof createNumberDisplay> & {
  preference: NumberFormat;
  setPreference: (value: string) => void;
};

const NumberFormatContext = createContext<NumberFormatValue>({
  preference: "auto",
  setPreference: () => {},
  ...createNumberDisplay("auto", "en-US"),
});

export function NumberFormatProvider({
  initial,
  children,
}: {
  initial: NumberFormat;
  children: ReactNode;
}) {
  const [preference, setValue] = useState(initial);
  const language = useSyncExternalStore(
    subscribe,
    () => navigator.language || "en-US",
    () => "en-US",
  );
  const format = useMemo(
    () => createNumberDisplay(preference, language),
    [preference, language],
  );

  function setPreference(value: string) {
    const next = numberFormatPreference(value);
    document.cookie = preferenceCookie(NUMBER_FORMAT_COOKIE, next);
    setValue(next);
  }

  return (
    <NumberFormatContext.Provider
      value={{ preference, setPreference, ...format }}
    >
      {children}
    </NumberFormatContext.Provider>
  );
}

export function useNumberFormat() {
  return useContext(NumberFormatContext);
}

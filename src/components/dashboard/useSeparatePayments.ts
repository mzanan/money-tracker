import { useSyncExternalStore } from "react";

const key = "money:separate-payments";
let fallback: string | undefined;

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener(key, refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener(key, refresh);
  };
}

function read() {
  try {
    return fallback ?? localStorage.getItem(key) ?? "";
  } catch {
    return fallback ?? "";
  }
}

function pairs(value: string) {
  return new Set(value.split(",").filter(Boolean));
}

export function useSeparatePayments() {
  return pairs(useSyncExternalStore(subscribe, read, () => ""));
}

export function setSeparate(pair: string, separate: boolean) {
  const current = pairs(read());
  if (separate) current.add(pair);
  else current.delete(pair);
  const value = Array.from(current).join(",");
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
    fallback = undefined;
  } catch {
    fallback = value;
  }
  window.dispatchEvent(new Event(key));
}

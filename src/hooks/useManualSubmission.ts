"use client";

import { useRef } from "react";
import type { ActionResult } from "@/lib/actions/transactions";

export function newSubmissionId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(
    bytes,
    (byte, i) =>
      ([4, 6, 8, 10].includes(i) ? "-" : "") +
      byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function useManualSubmission() {
  const request = useRef<string | null>(null);

  return function prepare<T>(
    save: (submissionId: string) => Promise<ActionResult<T>>,
  ) {
    return async () => {
      const id = (request.current ??= newSubmissionId());
      const result = await save(id);
      if (result.ok && request.current === id) request.current = null;
      return result;
    };
  };
}

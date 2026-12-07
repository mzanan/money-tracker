"use client";

import { useEffect } from "react";
import posthog from "posthog-js";

export function useReportError(error: Error & { digest?: string }) {
  useEffect(() => {
    if (!posthog.__loaded) return;
    posthog.captureException(error, { digest: error.digest });
  }, [error]);
}

import "server-only";

import { after } from "next/server";

import { ActionError } from "@/lib/actionError";
import { captureServerException } from "@/lib/errorTracking";

export function actionErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ActionError) return error.message;
  console.error(fallback, error);
  after(() => captureServerException(error, { action: fallback }));
  return fallback;
}

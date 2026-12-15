import "server-only";

import { PostHog } from "posthog-node";

import {
  POSTHOG_INGEST_HOST,
  isProductionDeployment,
  siteHostProperty,
} from "@/lib/analytics";
import { scrubError } from "@/lib/errorScrub";

let client: PostHog | null | undefined;

function serverClient(): PostHog | null {
  if (client !== undefined) return client;
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
  client =
    token && isProductionDeployment
      ? new PostHog(token, {
          host: POSTHOG_INGEST_HOST,
          flushAt: 1,
          requestTimeout: 2000,
          captureMaxRetries: 0,
        })
      : null;
  return client;
}

export async function captureServerException(
  error: unknown,
  properties: Record<string, string | undefined> = {},
): Promise<void> {
  const posthog = serverClient();
  if (!posthog) return;
  try {
    await posthog.captureExceptionImmediate(scrubError(error), {
      properties: { ...siteHostProperty(), ...properties },
    });
  } catch {
    return;
  }
}

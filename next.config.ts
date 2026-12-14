import type { NextConfig } from "next";
import { withPostHogConfig } from "@posthog/nextjs-config";
import {
  POSTHOG_PROJECT_ID,
  POSTHOG_UI_HOST,
  posthogRewrites,
  trailingSlashRedirect,
} from "./src/lib/analytics";
import { securityHeaders } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  env: {
    BUILD_COMMIT_SHA: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
    BUILD_TIME: new Date().toISOString(),
  },
  devIndicators: false,
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return posthogRewrites;
  },
  async redirects() {
    return [trailingSlashRedirect];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  experimental: {
    staleTimes: {
      dynamic: 60,
    },
  },
};

const sourceMapsKey = process.env.POSTHOG_PERSONAL_API_KEY;

export default sourceMapsKey
  ? withPostHogConfig(nextConfig, {
      personalApiKey: sourceMapsKey,
      projectId: POSTHOG_PROJECT_ID,
      host: POSTHOG_UI_HOST,
      sourcemaps: {
        enabled: true,
        releaseName: "money-tracker",
        releaseVersion: process.env.VERCEL_GIT_COMMIT_SHA,
        deleteAfterUpload: true,
        failOnError: false,
      },
    })
  : nextConfig;

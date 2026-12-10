import { formatDateShort } from "@/lib/dates";

const SHORT_SHA_LENGTH = 7;

export function buildVersionText(sha: string, builtAt: string): string {
  const version = sha ? sha.slice(0, SHORT_SHA_LENGTH) : "local build";
  const day = builtAt.slice(0, 10);
  const time = builtAt.slice(11, 16);
  return day
    ? `${version} · built ${formatDateShort(day)}, ${time} UTC`
    : version;
}

export function currentBuildVersion(): string {
  return buildVersionText(
    process.env.BUILD_COMMIT_SHA ?? "",
    process.env.BUILD_TIME ?? "",
  );
}

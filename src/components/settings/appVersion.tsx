import { currentBuildVersion } from "@/lib/buildInfo";

export function AppVersion() {
  return (
    <p className="text-muted-foreground font-mono text-xs">
      Version {currentBuildVersion()}
    </p>
  );
}

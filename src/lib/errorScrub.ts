type PgCause = {
  code?: string;
  message?: string;
  table?: string;
  column?: string;
  constraint?: string;
};

const NAME_ONLY_SQLSTATE_CLASS = "42";
const MAX_SCRUB_DEPTH = 5;

function isDrizzleQueryError(
  error: unknown,
): error is Error & { query: string; cause?: PgCause } {
  return (
    error instanceof Error &&
    "query" in error &&
    "params" in error &&
    typeof error.query === "string"
  );
}

function causeSummary(cause: PgCause | undefined): string {
  if (!cause) return "";
  const parts = [
    cause.code,
    cause.code?.startsWith(NAME_ONLY_SQLSTATE_CLASS)
      ? cause.message
      : undefined,
    cause.table && `table=${cause.table}`,
    cause.column && `column=${cause.column}`,
    cause.constraint && `constraint=${cause.constraint}`,
  ].filter(Boolean);
  return parts.length ? `\ncause: ${parts.join(" ")}` : "";
}

function scrubDrizzleError(
  error: Error & { query: string; cause?: PgCause },
): Error {
  const scrubbed = new Error(
    `Failed query: ${error.query}${causeSummary(error.cause)}`,
  );
  scrubbed.name = "DrizzleQueryError";
  const frames = error.stack
    ?.split("\n")
    .filter((line) => /^\s+at /.test(line));
  scrubbed.stack = [
    `${scrubbed.name}: ${scrubbed.message}`,
    ...(frames ?? []),
  ].join("\n");
  return scrubbed;
}

export function scrubError(error: unknown, depth = 0): unknown {
  if (isDrizzleQueryError(error)) return scrubDrizzleError(error);
  if (!(error instanceof Error) || depth >= MAX_SCRUB_DEPTH) return error;
  if (error instanceof AggregateError) {
    error.errors = error.errors.map((inner) => scrubError(inner, depth + 1));
  }
  if (error.cause !== undefined) {
    error.cause = scrubError(error.cause, depth + 1);
  }
  return error;
}

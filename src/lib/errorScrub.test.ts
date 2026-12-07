import { DrizzleQueryError } from "drizzle-orm/errors";
import { describe, expect, it } from "vitest";

import { scrubError } from "@/lib/errorScrub";

describe("scrubError", () => {
  it("drops query params and value-bearing cause messages", () => {
    const cause = Object.assign(
      new Error('invalid input syntax for type numeric: "secret-note"'),
      { code: "22P02", table: "ledger_lines" },
    );
    const original = new DrizzleQueryError(
      "insert into ledger_lines values ($1, $2)",
      ["1250.50", "rent for my landlord"],
      cause,
    );
    const scrubbed = scrubError(original) as Error;
    const text = `${scrubbed.message}\n${scrubbed.stack}`;
    expect(text).toContain("insert into ledger_lines values ($1, $2)");
    expect(text).toContain("22P02");
    expect(text).not.toContain("1250.50");
    expect(text).not.toContain("landlord");
    expect(text).not.toContain("secret-note");
  });

  it("keeps the cause message for undefined-object errors", () => {
    const cause = Object.assign(
      new Error('relation "ledger_lines" does not exist'),
      { code: "42P01" },
    );
    const scrubbed = scrubError(
      new DrizzleQueryError("select 1", [], cause),
    ) as Error;
    expect(scrubbed.message).toContain(
      'relation "ledger_lines" does not exist',
    );
  });

  it("scrubs Drizzle errors nested as cause or inside AggregateError", () => {
    const drizzle = new DrizzleQueryError("select $1", [
      "rent for my landlord",
    ]);
    const wrapped = new Error("outer", { cause: drizzle });
    const aggregate = new AggregateError([drizzle], "many");
    const wrappedCause = (scrubError(wrapped) as Error).cause as Error;
    const aggregateInner = (scrubError(aggregate) as AggregateError).errors[0];
    expect(wrappedCause.message).not.toContain("landlord");
    expect((aggregateInner as Error).message).not.toContain("landlord");
  });

  it("returns other errors untouched", () => {
    const error = new Error("plain");
    expect(scrubError(error)).toBe(error);
  });
});

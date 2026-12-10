import { describe, expect, it } from "vitest";

import { formatDayLong } from "./dates";

describe("formatDayLong", () => {
  it("labels days against the given today, not the runtime clock", () => {
    expect(formatDayLong("2026-12-10", "2026-12-10")).toBe("Today");
    expect(formatDayLong("2026-12-09", "2026-12-10")).toBe("Yesterday");
    expect(formatDayLong("2026-12-08", "2026-12-10")).toBe(
      "Tuesday, December 8",
    );
  });

  it("handles month and year boundaries", () => {
    expect(formatDayLong("2026-12-31", "2027-01-01")).toBe("Yesterday");
    expect(formatDayLong("2026-11-30", "2026-12-01")).toBe("Yesterday");
  });

  it("keeps Yesterday on the day after a daylight saving change", () => {
    expect(formatDayLong("2026-10-25", "2026-10-26")).toBe("Yesterday");
    expect(formatDayLong("2026-11-01", "2026-11-02")).toBe("Yesterday");
    expect(formatDayLong("2027-04-04", "2027-04-05")).toBe("Yesterday");
  });
});

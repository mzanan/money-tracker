import { describe, expect, it } from "vitest";

import { buildVersionText } from "./buildInfo";

describe("buildVersionText", () => {
  it("shows the short commit and build day", () => {
    expect(
      buildVersionText(
        "cbdd0bc1234567890abcdef",
        "2026-12-09T16:40:00.000Z",
      ),
    ).toBe("cbdd0bc · built Dec 9, 2026, 16:40 UTC");
  });

  it("names a local build without a commit", () => {
    expect(buildVersionText("", "2026-12-09T16:40:00.000Z")).toBe(
      "local build · built Dec 9, 2026, 16:40 UTC",
    );
  });
});

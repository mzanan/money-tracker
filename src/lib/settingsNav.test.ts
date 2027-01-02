import { describe, expect, it } from "vitest";

import {
  SETTINGS_SLUGS,
  activeSectionIndex,
  hashSlug,
  legacySettingsSlug,
  settingsHref,
} from "./settingsNav";

describe("activeSectionIndex", () => {
  it("starts on the first section before any has reached the offset", () => {
    expect(
      activeSectionIndex({
        tops: [120, 600, 1200],
        offset: 100,
        atBottom: false,
      }),
    ).toBe(0);
  });

  it("picks the last section whose top passed the offset", () => {
    expect(
      activeSectionIndex({
        tops: [-500, 40, 700],
        offset: 100,
        atBottom: false,
      }),
    ).toBe(1);
  });

  it("selects the last section at the bottom of the page", () => {
    expect(
      activeSectionIndex({
        tops: [-900, -300, 400],
        offset: 100,
        atBottom: true,
      }),
    ).toBe(2);
  });

  it("returns -1 without sections", () => {
    expect(activeSectionIndex({ tops: [], offset: 100, atBottom: false })).toBe(
      -1,
    );
  });
});

describe("legacySettingsSlug", () => {
  it("maps the old tab names to sections", () => {
    expect(legacySettingsSlug("data")).toBe("import");
    expect(legacySettingsSlug("cash")).toBe("accounts");
    expect(legacySettingsSlug("general")).toBe("profile");
  });

  it("returns null without a known tab", () => {
    expect(legacySettingsSlug(undefined)).toBeNull();
    expect(legacySettingsSlug("other")).toBeNull();
  });
});

describe("settingsHref", () => {
  it("links to the section anchor", () => {
    expect(settingsHref("privacy")).toBe("/settings#privacy");
  });
});

describe("hashSlug", () => {
  it("ignores bookmarks for the removed non-daily panel", () => {
    expect(hashSlug("#non-daily", SETTINGS_SLUGS)).toBeNull();
  });

  it("reads a known section from the hash", () => {
    expect(hashSlug("#integrations", ["profile", "integrations"])).toBe(
      "integrations",
    );
  });

  it("ignores unknown or empty hashes", () => {
    expect(hashSlug("#nope", ["profile"])).toBeNull();
    expect(hashSlug("", ["profile"])).toBeNull();
  });
});

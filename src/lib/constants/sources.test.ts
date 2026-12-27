import { describe, expect, it } from "vitest";

import { withdrawalSourceOptions } from "./sources";

describe("withdrawal account selection", () => {
  it("suggests the only bank for Cash without starting a draft", () => {
    expect(withdrawalSourceOptions(["manual", "wise"], "manual", null)).toEqual(
      {
        origins: ["wise"],
        initial: "wise",
        retained: null,
      },
    );
  });

  it("keeps the existing withdrawal origin when the expense account changes", () => {
    expect(
      withdrawalSourceOptions(["manual", "wise", "bank"], "bank", "wise"),
    ).toEqual({
      origins: ["wise", "bank"],
      initial: "wise",
      retained: "wise",
    });
  });

  it("requires a choice when Cash has several possible origins", () => {
    expect(
      withdrawalSourceOptions(["wise", "bank"], "manual", null).initial,
    ).toBeNull();
  });

  it("never reuses a missing account or suggests Cash or a synced account", () => {
    expect(
      withdrawalSourceOptions(["manual", "bybit"], "manual", "wise"),
    ).toEqual({
      origins: [],
      retained: null,
      initial: null,
    });
  });
});

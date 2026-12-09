import { describe, expect, it } from "vitest";

import {
  NETWORK_MESSAGE,
  OFFLINE_MESSAGE,
  SERVER_MESSAGE,
  thrownActionMessage,
} from "./thrownActionMessage";

describe("thrownActionMessage", () => {
  it("reports offline first", () => {
    expect(thrownActionMessage(new Error("anything"), false)).toBe(
      OFFLINE_MESSAGE,
    );
  });

  it.each([
    "Failed to fetch",
    "Load failed",
    "NetworkError when attempting to fetch resource.",
    "The network connection was lost.",
  ])("maps the browser fetch failure %s to a connection message", (text) => {
    expect(thrownActionMessage(new TypeError(text), true)).toBe(
      NETWORK_MESSAGE,
    );
  });

  it("hides raw server errors behind a plain message", () => {
    expect(
      thrownActionMessage(
        new Error("An error occurred in the Server Components render."),
        true,
      ),
    ).toBe(SERVER_MESSAGE);
    expect(thrownActionMessage("boom", true)).toBe(SERVER_MESSAGE);
  });
});

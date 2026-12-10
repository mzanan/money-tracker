import { describe, expect, it, vi } from "vitest";

import { safeAction } from "@/lib/safeAction";
import { NETWORK_MESSAGE, SERVER_MESSAGE } from "@/lib/thrownActionMessage";

describe("safeAction", () => {
  it("passes the action result through", async () => {
    await expect(
      safeAction(async () => ({ ok: true, data: 1 })),
    ).resolves.toEqual({
      ok: true,
      data: 1,
    });
  });

  it("turns a dropped connection into an error result", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await safeAction(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(result).toEqual({ ok: false, error: NETWORK_MESSAGE });
  });

  it("turns any other throw into the server message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await safeAction(async () => {
      throw new Error("boom");
    });
    expect(result).toEqual({ ok: false, error: SERVER_MESSAGE });
  });
});

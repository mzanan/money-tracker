import { expect, it, vi } from "vitest";

import { insertAccountIfMissing } from "@/lib/data/accounts";
import { createAccount } from "./accounts";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({ getUser: async () => ({ id: "owner" }) }));
vi.mock("@/lib/data/sources", () => ({ getImportedSources: async () => [] }));
vi.mock("@/lib/data/accounts", () => ({
  listAccounts: async () => [],
  insertAccountIfMissing: vi.fn(),
}));

it("reserves normalized integration names but allows a distinct manual account", async () => {
  expect(await createAccount(" ByBít ")).toMatchObject({ ok: false });
  expect(insertAccountIfMissing).not.toHaveBeenCalled();
  expect(await createAccount("Bybit manual")).toEqual({
    ok: true,
    data: { source: "bybit manual" },
  });
  expect(insertAccountIfMissing).toHaveBeenCalledOnce();
});

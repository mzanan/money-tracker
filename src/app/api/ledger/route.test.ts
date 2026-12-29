import { beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  month: vi.fn(),
  bell: vi.fn(),
  history: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ getSessionResult: mocks.session }));
vi.mock("@/lib/data/monthData", () => ({ getMonthPageData: mocks.month }));

vi.mock("@/lib/data/reminders", () => ({ getBellReminders: mocks.bell }));
vi.mock("@/lib/data/historyPage", () => ({ historyPage: mocks.history }));
vi.mock("@/lib/data/userSettings", () => ({
  getUserTimezone: async () => ({ timezone: "Asia/Ho_Chi_Minh" }),
  getUserSettings: async () => ({ base_currency: "VND" }),
}));
vi.mock("@/lib/preferences.server", () => ({
  userToday: async () => "2026-12-26",
}));

function request(body: unknown, session = "fingerprint") {
  return POST(
    new Request("http://localhost/api/ledger", {
      method: "POST",
      headers: { "X-Ledger-Session": session },
      body: JSON.stringify(body),
    }),
  );
}
const input = { kind: "month", month: "2026-12", home: true };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({
    status: "ok",
    user: { id: "owner", ledgerSession: "fingerprint" },
  });
});
it("uses only the authenticated owner and prevents HTTP caching", async () => {
  mocks.month.mockResolvedValue({ movements: [] });
  const res = await request({ ...input, userId: "someone else" });
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(mocks.month).toHaveBeenCalledWith("owner", "2026-12", true);
});
it("refreshes due payments for the current session after another tab pays", async () => {
  const query = { kind: "bell", userId: "other", timezone: "UTC" };
  const today = "2026-12-29";
  const before = { rows: [{ label: "Internet" }], today };
  const after = { rows: [], today };
  mocks.bell.mockResolvedValueOnce(before).mockResolvedValueOnce(after);
  expect((await request(query, "previous")).status).toBe(409);
  expect(mocks.bell).not.toHaveBeenCalled();
  const first = await request(query);
  expect(first.headers.get("cache-control")).toBe("private, no-store");
  expect(await first.json()).toEqual(before);
  expect(await (await request(query)).json()).toEqual(after);
  expect(mocks.bell).toHaveBeenLastCalledWith("owner", "Asia/Ho_Chi_Minh");
});
it("validates the active session without sending account details or reading a month", async () => {
  const res = await request({ kind: "session" });
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(await res.json()).toBeNull();
  const expired = await request({ kind: "session" }, "previous");
  expect(expired.status).toBe(409);
  expect(expired.headers.get("cache-control")).toBe("private, no-store");
  expect(await expired.json()).toBeNull();
  expect(mocks.month).not.toHaveBeenCalled();
});
it("does not read on a stale session, expired login or auth error", async () => {
  expect((await request(input, "old")).status).toBe(409);
  mocks.session.mockResolvedValueOnce({ status: "none" });
  expect((await request(input)).status).toBe(401);
  mocks.session.mockResolvedValueOnce({ status: "error" });
  expect((await request(input)).status).toBe(503);
  expect(mocks.month).not.toHaveBeenCalled();
});
it("filters in the displayed currency when a different tab changes settings", async () => {
  const body = {
    kind: "history",
    source: "wise",
    flow: "all",
    currency: "USD",
    min: 100,
    before: null,
  };
  mocks.history.mockResolvedValue({ matches: [] });
  expect((await request(body)).status).toBe(200);
  expect(mocks.history).toHaveBeenCalledWith(
    "owner",
    "2026-12-26",
    "USD",
    body,
    null,
  );
  expect((await request({ ...body, currency: "constructor" })).status).toBe(
    400,
  );
  expect(mocks.history).toHaveBeenCalledTimes(1);
});
it.each(["2026-13", "2026-00", "2026-1", "0000-01"])(
  "rejects invalid month %s",
  async (month) => {
    expect((await request({ ...input, month })).status).toBe(400);
    expect(mocks.month).not.toHaveBeenCalled();
  },
);

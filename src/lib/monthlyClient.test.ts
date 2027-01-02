import { onlineManager, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import {
  connectSession,
  createLedgerClient,
  ledgerChanged,
  ledgerKey,
  leaveSession,
  monthKey,
  readLedger,
  signedOut,
} from "./monthlyClient";

afterEach(() => vi.unstubAllGlobals());
function tab(session?: string) {
  const win = Object.assign(new EventTarget(), {
    location: { replace: vi.fn() },
  });
  vi.stubGlobal("window", win);
  const client = createLedgerClient();
  const close = vi.fn();
  const verified = vi.fn();
  const disconnect = connectSession(client, close, session, verified);
  return { win, client, close, disconnect, verified };
}
it("reads a month once and reuses it only within the same session", async () => {
  const key = monthKey("one", "2026-12", true);
  const { client, disconnect } = tab();
  const queryFn = vi
    .fn()
    .mockResolvedValueOnce("December")
    .mockResolvedValueOnce("November");
  const observer = new QueryObserver(client, {
    queryKey: key,
    queryFn,
    staleTime: 60000,
  });
  const unsubscribe = observer.subscribe(() => {});
  await vi.waitFor(() =>
    expect(observer.getCurrentResult().data).toBe("December"),
  );
  const other = monthKey("one", "2026-11", true);
  observer.setOptions({ queryKey: other, queryFn, staleTime: 60000 });
  await vi.waitFor(() =>
    expect(observer.getCurrentResult().data).toBe("November"),
  );
  observer.setOptions({ queryKey: key, queryFn, staleTime: 60000 });
  expect(observer.getCurrentResult().data).toBe("December");
  expect(queryFn).toHaveBeenCalledTimes(2);
  expect(client.getQueryData(monthKey("two", "2026-12", true))).toBeUndefined();
  unsubscribe();
  disconnect();
});
it("rejects a delayed page when the account has already changed", async () => {
  const fetch = vi.fn(async () => new Response(null, { status: 409 }));
  vi.stubGlobal("fetch", fetch);
  const { client, close, disconnect, verified, win } = tab("previous");
  client.setQueryData(monthKey("previous", "2026-12", true), "private");
  await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(fetch).toHaveBeenCalledWith(
    "/api/ledger",
    expect.objectContaining({
      cache: "no-store",
      headers: expect.objectContaining({ "X-Ledger-Session": "previous" }),
      body: JSON.stringify({ kind: "session" }),
    }),
  );
  expect(verified).not.toHaveBeenCalled();
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  expect(win.location.replace).toHaveBeenCalledWith("/");
  disconnect();
});
it("keeps the session closed on a failed initial check and recovers on focus", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json(null));
  vi.stubGlobal("fetch", fetch);
  const { win, close, disconnect, verified } = tab("current");
  await vi.waitFor(() =>
    expect(verified).toHaveBeenCalledWith(expect.any(Error)),
  );
  expect(verified).not.toHaveBeenCalledWith("verified");
  win.dispatchEvent(new Event("focus"));
  await vi.waitFor(() => expect(verified).toHaveBeenLastCalledWith("verified"));
  expect(close).not.toHaveBeenCalled();
  disconnect();
});
it("still verifies a page on focus when only the bell is active", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(null))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  const { client, win, disconnect, verified } = tab("current");
  await vi.waitFor(() => expect(verified).toHaveBeenCalledWith("verified"));
  const queryFn = vi.fn(async () => ["Gym"]);
  const bell = new QueryObserver(client, {
    queryKey: [...ledgerKey, "current", "bell"],
    meta: { background: true },
    initialData: ["Gym", "Internet"],
    queryFn,
  });
  const stop = bell.subscribe(() => {});
  win.dispatchEvent(new Event("focus"));
  await vi.waitFor(() =>
    expect(verified).toHaveBeenLastCalledWith(expect.any(Error)),
  );
  expect(bell.getCurrentResult().data).toEqual(["Gym"]);
  stop();
  disconnect();
});
it("ignores an earlier verification after disconnecting", async () => {
  let finish!: (r: Response) => void;
  const response = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(() => response),
  );
  const { verified, disconnect, close } = tab("old");
  disconnect();
  finish(Response.json(null));
  await response;
  expect(verified).not.toHaveBeenCalled();
  expect(close).not.toHaveBeenCalled();
});
it("stops listening to the previous session as soon as it is closed", () => {
  const { close, disconnect } = tab();
  leaveSession();
  leaveSession();
  expect(close).toHaveBeenCalledOnce();
  disconnect();
});
it("invalidates an active second tab on write and refreshes on focus", async () => {
  const a = tab(),
    b = tab();
  const key = monthKey("one", "2026-12", true);
  b.client.setQueryData(key, "old");
  const queryFn = vi.fn(async () => "new");
  const observer = new QueryObserver(b.client, {
    queryKey: key,
    queryFn,
    staleTime: 60000,
  });
  const stop = observer.subscribe(() => {});
  vi.stubGlobal("window", a.win);
  ledgerChanged();
  await vi.waitFor(() => expect(b.client.getQueryData(key)).toBe("new"));
  b.win.dispatchEvent(new Event("focus"));
  await vi.waitFor(() => expect(queryFn).toHaveBeenCalledTimes(2));
  signedOut();
  await vi.waitFor(() => expect(b.close).toHaveBeenCalled());
  expect(b.client.getQueryCache().getAll()).toHaveLength(0);
  stop();
  a.disconnect();
  vi.stubGlobal("window", b.win);
  b.disconnect();
});
it.each([401, 409])("clears private reads on status %i", async (status) => {
  const { client, close, disconnect } = tab();
  client.setQueryData(monthKey("old", "2026-12", true), "private");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status })),
  );
  await expect(
    readLedger("old", {}, new AbortController().signal),
  ).rejects.toThrow();
  expect(close).toHaveBeenCalledOnce();
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  disconnect();
});
it("aborts pending reads and ignores a late response after logout", async () => {
  const { client, disconnect } = tab();
  let finish!: (r: Response) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise<Response>((r) => {
          finish = r;
        }),
    ),
  );
  const queryKey = monthKey("one", "2026-12", true);
  const result = client.fetchQuery({
    queryKey,
    queryFn: ({ signal }) => readLedger("one", {}, signal),
  });
  leaveSession();
  finish(Response.json("late"));
  await expect(result).rejects.toThrow();
  expect(client.getQueryData(queryKey)).toBeUndefined();
  disconnect();
});

it("discards a visited month after a write before another navigation can display it", () => {
  const { client, disconnect } = tab();
  const month = monthKey("one", "2026-11", true);
  client.setQueryData(month, "deleted expense");
  client.setQueryData(["other"], "unchanged");
  ledgerChanged();
  expect(client.getQueryData(month)).toBeUndefined();
  expect(client.getQueryData(["other"])).toBe("unchanged");
  disconnect();
});

it("keeps a newer refetch when an older request resolves last", async () => {
  const { client, disconnect } = tab();
  const key = monthKey("one", "2026-11", true);
  let finish!: (value: string) => void;
  const initial = new Promise<string>((r) => {
    finish = r;
  });
  const read = vi
    .fn()
    .mockReturnValueOnce(initial)
    .mockResolvedValueOnce("new");
  const observer = new QueryObserver(client, {
    queryKey: key,
    queryFn: ({ signal }) => read(signal),
  });
  const stop = observer.subscribe(() => {});
  ledgerChanged();
  await vi.waitFor(() => expect(client.getQueryData(key)).toBe("new"));
  expect(read.mock.calls[0][0].aborted).toBe(true);
  finish("old");
  await initial;
  expect(client.getQueryData(key)).toBe("new");
  expect(read).toHaveBeenCalledTimes(2);
  stop();
  disconnect();
});

it("reports an offline refresh error and recovers when the connection returns", async () => {
  const { client, disconnect } = tab();
  const key = monthKey("one", "2026-12", true);
  client.mount();
  client.setQueryData(key, 110);
  const observer = new QueryObserver(client, {
    queryKey: key,
    queryFn: vi
      .fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(80),
  });
  const unsubscribe = observer.subscribe(() => {});
  try {
    onlineManager.setOnline(false);
    ledgerChanged();
    await vi.waitFor(() =>
      expect(observer.getCurrentResult().isRefetchError).toBe(true),
    );
    onlineManager.setOnline(true);
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toBe(80));
  } finally {
    unsubscribe();
    disconnect();
    client.unmount();
    client.clear();
    onlineManager.setOnline(true);
  }
});

it.each(["ledger-close", "ledger-expired"])(
  "removes the expense draft on %s",
  (event) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(null)),
    );
    const removeItem = vi.fn();
    vi.stubGlobal("sessionStorage", { removeItem });
    const { win } = tab("current");
    win.dispatchEvent(new Event(event));
    expect(removeItem).toHaveBeenCalledExactlyOnceWith("mt:expense-draft:v1");
  },
);

it("keeps the draft when refreshing a page restored from browser history", () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(null)),
  );
  const removeItem = vi.fn();
  vi.stubGlobal("sessionStorage", { removeItem });
  const { win } = tab("current");
  win.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
  expect(removeItem).not.toHaveBeenCalled();
  expect(win.location.replace).toHaveBeenCalledWith("/");
});

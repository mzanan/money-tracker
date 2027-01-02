import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { BottomNav } from "./bottomNav";
import { Sidebar } from "./sidebar";

const location = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => location.path }));
vi.mock("next/link", () => ({ default: "a" }));
vi.mock("./useSignOut", () => ({ useSignOut: () => undefined }));
vi.mock("./baseCurrencyPicker", () => ({ BaseCurrencyPicker: () => null }));
vi.mock("./brand", () => ({ Brand: () => null }));
vi.mock("./reminderBell", () => ({ ReminderBell: () => null }));
vi.mock("./themeToggle", () => ({ ThemeToggle: () => null }));
vi.mock("@/components/assistant/assistantWidget", () => ({
  AssistantWidget: () => null,
}));

for (const Nav of [Sidebar, BottomNav]) {
  function active(path: string) {
    location.path = path;
    const html = renderToStaticMarkup(
      Nav === BottomNav
        ? createElement(BottomNav, { onAction: vi.fn() })
        : createElement(Sidebar, { bell: { rows: [], today: "2026-12-28" } }),
    );
    expect(html).not.toContain('href="/home"');
    return [...html.matchAll(/<a href="([^"]+)" aria-current="page"/g)].map(
      (match) => match[1],
    );
  }

  it.each(["/", "/settings", "/dashboard"])(
    `${Nav.name} selects only %s`,
    (path) => {
      expect(active(path)).toEqual([path]);
    },
  );

  it(`${Nav.name} keeps Home active on the internal rewrite destination`, () => {
    expect(active("/home")).toEqual(["/"]);
  });

  it.each([
    "/home/",
    "/home/other",
    "/Home",
    "/dashboard/other",
    "/settings/other",
  ])(`${Nav.name} keeps exact matching on %s`, (path) => {
    expect(active(path)).toEqual([]);
  });
}

it("keeps one primary entry action and Scan between Dashboard and Settings", () => {
  location.path = "/";
  const html = renderToStaticMarkup(
    createElement(BottomNav, { onAction: vi.fn() }),
  );
  expect(html).toMatch(
    /Dashboard.*aria-label="Add transaction".*Scan.*Settings/,
  );
  expect(html.match(/aria-haspopup="dialog"/g)).toHaveLength(2);
});

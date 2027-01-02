import type { RecurringPayment } from "@/types/db";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { ReminderBell } from "./reminderBell";

const { start, push, pop, form } = vi.hoisted(() => ({
  start: vi.fn(),
  push: vi.fn(),
  pop: vi.fn(),
  form: vi.fn(),
}));

vi.mock("./useReminderBell", () => ({
  useReminderBell: ({ rows }: { rows: unknown[] }) => ({
    rows,
    count: rows.length,
    open: true,
  }),
}));
vi.mock("@/components/transactions/dashboardPanel", () => ({
  DashboardPanel: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/transactions/drawerStepContext", () => ({
  useDrawerStep: () => ({ push, pop }),
}));
vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    onClick,
    variant,
  }: {
    children: ReactNode;
    onClick: () => void;
    variant: string;
  }) => {
    if (variant === "secondary") start.mockImplementation(onClick);
    return children;
  },
}));
vi.mock("@/components/ui/drawer", () => ({ DrawerCloseButton: () => null }));
vi.mock("@/components/reminders/paymentTable", () => ({
  PaymentTable: () => "Upcoming bills",
}));
vi.mock("@/components/reminders/reminderFormStep", () => ({
  ReminderFormStep: form,
}));

it.each([false, true])(
  "starts a bill in the current drawer with upcoming payments present = %s",
  (hasBills) => {
    vi.clearAllMocks();
    start.mockReset();
    const html = renderToStaticMarkup(
      createElement(ReminderBell, {
        rows: hasBills
          ? [{ id: "example", label: "Rent" } as RecurringPayment]
          : [],
        today: "2026-12-30",
      }),
    );
    expect(html).toContain(
      hasBills ? "Upcoming bills" : "No payments due soon",
    );
    expect(html).toContain("New recurring reminder");
    expect(push).not.toHaveBeenCalled();
    start();
    expect(push).toHaveBeenCalledTimes(1);
    const [{ content }] = push.mock.calls[0];
    expect(content.type).toBe(form);
    expect(content.props.onBack).toBe(pop);
    expect(content.props.seed).toBeUndefined();
    expect(content.props.reminder).toBeUndefined();
  },
);

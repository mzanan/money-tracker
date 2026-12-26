"use client";
import { ledgerChanged } from "@/lib/monthlyClient";

import { useRef, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";

import { useConfirm } from "@/components/providers/confirmProvider";

import { safeAction } from "@/lib/safeAction";

import type { ActionResult } from "@/lib/actions/transactions";

interface RunOptions<T> {
  confirm?: string;
  success?: string | ((data: T | undefined) => string);
  onSuccess?: (data: T | undefined) => void;
  onError?: (error: string) => void;
  refresh?: boolean;
}

export function useServerAction() {
  const router = useRouter();
  const path = usePathname();
  const confirm = useConfirm();
  const [pending, startTransition] = useTransition();
  const runningRef = useRef(false);

  async function run<T>(
    action: () => Promise<ActionResult<T>>,
    options: RunOptions<T> = {},
  ) {
    if (runningRef.current) return;
    runningRef.current = true;

    if (options.confirm && !(await confirm(options.confirm))) {
      runningRef.current = false;
      return;
    }

    startTransition(async () => {
      try {
        const result = await safeAction(action);
        ledgerChanged();
        if (!result.ok) {
          toast.error(result.error);
          options.onError?.(result.error);
          return;
        }
        if (options.success) {
          toast.success(
            typeof options.success === "function"
              ? options.success(result.data)
              : options.success,
          );
        }
        options.onSuccess?.(result.data);
        if (
          options.refresh !== false &&
          path !== "/" &&
          path !== "/home" &&
          !path.startsWith("/month/")
        )
          router.refresh();
      } finally {
        runningRef.current = false;
      }
    });
  }

  return { run, pending };
}

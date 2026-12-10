import type { ActionResult } from "@/lib/actions/transactions";
import { thrownActionMessage } from "@/lib/thrownActionMessage";

export async function safeAction<T>(
  call: () => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    return await call();
  } catch (error) {
    console.error(error);
    const online =
      typeof navigator === "undefined" || navigator.onLine !== false;
    return { ok: false, error: thrownActionMessage(error, online) };
  }
}

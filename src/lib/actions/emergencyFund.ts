"use server";

import { revalidatePath } from "next/cache";
import { actionErrorMessage } from "@/lib/actionErrorMessage";
import type { ActionResult } from "@/lib/actions/transactions";
import { readEmergencyFund, saveFundSetting } from "@/lib/data/emergencyFund";
import { getUserTimezone } from "@/lib/data/userSettings";
import { userToday } from "@/lib/preferences.server";
import { fundSetting, type FundSetting } from "@/lib/schemas/emergencyFund";
import { getUser } from "@/lib/session";

export async function updateEmergencyFund(
  input: FundSetting,
): Promise<ActionResult> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  const parsed = fundSetting.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: "Invalid emergency fund setting" };
  try {
    await saveFundSetting(user.id, parsed.data);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Couldn't update emergency fund"),
    };
  }
}

export async function getEmergencyFund(): Promise<
  ActionResult<Awaited<ReturnType<typeof readEmergencyFund>>>
> {
  const user = await getUser();
  if (!user) return { ok: false, error: "Not authenticated" };
  try {
    const today = await userToday((await getUserTimezone(user.id))?.timezone);
    return { ok: true, data: await readEmergencyFund(user.id, today) };
  } catch (error) {
    return {
      ok: false,
      error: actionErrorMessage(error, "Couldn't load emergency fund"),
    };
  }
}

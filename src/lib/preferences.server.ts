import { cookies } from "next/headers";

import { numberFormatPreference } from "./numberFormat";
import { isValidTimezone, todayInTz } from "./dates";
import {
  DAY_TOTALS_ACCOUNT,
  DAY_TOTALS_COOKIE,
  HIDE_AMOUNTS_COOKIE,
  TIMEZONE_COOKIE,
  NUMBER_FORMAT_COOKIE,
} from "./preferences";

export async function readNumberFormatCookie() {
  const jar = await cookies();
  return numberFormatPreference(jar.get(NUMBER_FORMAT_COOKIE)?.value);
}

export async function readHideAmountsCookie(): Promise<boolean> {
  const jar = await cookies();
  return jar.get(HIDE_AMOUNTS_COOKIE)?.value === "1";
}

export async function readDayTotalsInAccountCookie(): Promise<boolean> {
  const jar = await cookies();
  return jar.get(DAY_TOTALS_COOKIE)?.value === DAY_TOTALS_ACCOUNT;
}

export async function readDeviceTimezoneCookie(): Promise<string> {
  const jar = await cookies();
  const device = jar.get(TIMEZONE_COOKIE)?.value;
  return device && isValidTimezone(device) ? device : "UTC";
}

export async function resolveTimezone(
  saved: string | null | undefined,
): Promise<string> {
  if (saved && isValidTimezone(saved)) return saved;
  return readDeviceTimezoneCookie();
}

export async function userToday(
  saved: string | null | undefined,
): Promise<string> {
  return todayInTz(await resolveTimezone(saved));
}

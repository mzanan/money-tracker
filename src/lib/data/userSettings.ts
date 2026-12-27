import { isNull, sql } from "drizzle-orm";
import { cache } from "react";

import {
  DEFAULT_BASE_CURRENCY,
  supportedOrDefault,
} from "@/lib/constants/currencies";
import { isValidTimezone } from "@/lib/dates";
import { findUserIdByCalendarToken } from "@/lib/db/preAuth";
import { forUser, type UserScope } from "@/lib/db/scope";
import { user_settings } from "@/lib/db/schema";
import type {
  AssistantSettings,
  ClientSettings,
  UserSettingsUpdate,
} from "@/types/db";

function validTimezoneOrNull(timezone: string | null): string | null {
  return timezone && isValidTimezone(timezone) ? timezone : null;
}

async function readUserSettings(
  userId: string,
): Promise<ClientSettings | null> {
  const rows = await forUser(userId)
    .select({
      user_id: user_settings.user_id,
      currencies: user_settings.currencies,
      fixed_labels: user_settings.fixed_labels,
      base_currency: user_settings.base_currency,
      timezone: user_settings.timezone,
      cash_enabled: user_settings.cash_enabled,
      default_source: user_settings.default_source,
      archived_sources: user_settings.archived_sources,
      ai_provider: user_settings.ai_provider,
      ai_model: user_settings.ai_model,
      ai_api_key: user_settings.ai_api_key,
      onboarded_at: user_settings.onboarded_at,
      created_at: user_settings.created_at,
      updated_at: user_settings.updated_at,
    })
    .from(user_settings)
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const { ai_api_key, ...rest } = row;
  return {
    ...rest,
    currencies: supportedOrDefault(rest.currencies),
    timezone: validTimezoneOrNull(rest.timezone),
    hasAiKey: Boolean(ai_api_key),
  };
}

export const getUserSettings = cache(readUserSettings);

export async function getAppSettings(userId: string): Promise<ClientSettings> {
  const settings = await getUserSettings(userId);
  if (settings) return settings;

  await forUser(userId)
    .insert(user_settings, {
      currencies: [DEFAULT_BASE_CURRENCY],
      base_currency: DEFAULT_BASE_CURRENCY,
    })
    .onConflictDoNothing({ target: user_settings.user_id });
  const created = await readUserSettings(userId);
  if (!created) throw new Error("Could not load account settings");
  return created;
}

export const getAssistantSettings = cache(
  async (userId: string): Promise<AssistantSettings | null> => {
    const rows = await forUser(userId)
      .select({
        base_currency: user_settings.base_currency,
        timezone: user_settings.timezone,
        ai_provider: user_settings.ai_provider,
        ai_model: user_settings.ai_model,
        ai_api_key: user_settings.ai_api_key,
      })
      .from(user_settings)
      .limit(1);
    const row = rows[0];
    return row ? { ...row, timezone: validTimezoneOrNull(row.timezone) } : null;
  },
);

export const getCalendarToken = cache(
  async (userId: string): Promise<string | null> => {
    const rows = await forUser(userId)
      .select({ calendar_token: user_settings.calendar_token })
      .from(user_settings)
      .limit(1);
    return rows[0]?.calendar_token ?? null;
  },
);

export async function getUserIdByCalendarToken(
  token: string,
): Promise<string | null> {
  return findUserIdByCalendarToken(token);
}

async function readSettings<
  K extends "timezone" | "archived_sources" | "currencies",
>(userId: string, columns: Pick<typeof user_settings, K>) {
  const rows = await forUser(userId)
    .select(columns)
    .from(user_settings)
    .limit(1);
  return rows[0];
}

export async function getUserTimezone(
  userId: string,
): Promise<{ timezone: string | null } | undefined> {
  return readSettings(userId, { timezone: user_settings.timezone });
}

export async function getArchivedSources(
  userId: string,
): Promise<{ archived_sources: string[] } | undefined> {
  return readSettings(userId, {
    archived_sources: user_settings.archived_sources,
  });
}

export async function getUserCurrencies(
  userId: string,
): Promise<{ currencies: string[] } | undefined> {
  return readSettings(userId, { currencies: user_settings.currencies });
}

export async function finishOnboarding(
  scope: UserScope,
  currency?: string,
  baseCurrency = currency,
) {
  const settings: UserSettingsUpdate = {
    onboarded_at: new Date().toISOString(),
  };
  if (currency && baseCurrency) {
    settings.currencies =
      currency === baseCurrency ? [currency] : [currency, baseCurrency];
    settings.base_currency = baseCurrency;
  }
  await scope.update(
    user_settings,
    settings,
    isNull(user_settings.onboarded_at),
  );
}

export async function updateDefaultSource(
  userId: string,
  source: string,
): Promise<void> {
  await forUser(userId).update(user_settings, { default_source: source });
}

export async function setSourceArchivedFlag(
  userId: string,
  source: string,
  archived: boolean,
): Promise<void> {
  const remaining = sql`(SELECT COALESCE(jsonb_agg(value), '[]'::jsonb) FROM jsonb_array_elements_text(${user_settings.archived_sources}) AS value WHERE value <> ${source})`;
  await forUser(userId).update(
    user_settings,
    archived
      ? {
          archived_sources: sql`${remaining} || jsonb_build_array(${source}::text)`,
          default_source: sql`CASE WHEN ${user_settings.default_source} = ${source} THEN NULL ELSE ${user_settings.default_source} END`,
        }
      : { archived_sources: remaining },
  );
}

export async function updateFixedLabels(
  userId: string,
  labels: string[],
): Promise<void> {
  await forUser(userId).update(user_settings, { fixed_labels: labels });
}

export async function updateAssistantKey(
  userId: string,
  values: Pick<UserSettingsUpdate, "ai_provider" | "ai_model" | "ai_api_key">,
): Promise<void> {
  await forUser(userId).update(user_settings, values);
}

export async function updateGeneralSettings(
  userId: string,
  values: Pick<UserSettingsUpdate, "currencies" | "base_currency" | "timezone">,
): Promise<void> {
  await forUser(userId).update(user_settings, {
    ...values,
    onboarded_at: sql`coalesce(${user_settings.onboarded_at}, ${new Date().toISOString()})`,
  });
}

export async function updateCalendarToken(
  userId: string,
  token: string | null,
): Promise<number> {
  const updated = await forUser(userId)
    .update(user_settings, { calendar_token: token })
    .returning({ id: user_settings.user_id });
  return updated.length;
}

import { z } from "zod";
import { CURRENCY_CODES, storageScale } from "@/lib/constants/currencies";
import { normalizeSource } from "@/lib/constants/sources";
import { fromMinor, toMinor } from "@/lib/ledger/amounts";

export const fundSetting = z
  .discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("reserve"),
      source: z.string().max(32).transform(normalizeSource).pipe(z.string()),
      currency: z.enum(CURRENCY_CODES),
      amount: z.number().positive().nullable(),
    }),
    z.strictObject({
      kind: z.literal("monthly"),
      currency: z.enum(CURRENCY_CODES),
      amount: z.number().nonnegative().nullable(),
    }),
  ])
  .refine(({ currency, amount }) => {
    if (amount === null) return true;
    const scale = storageScale(currency);
    const minor = toMinor(amount, scale);
    return Number.isSafeInteger(minor) && fromMinor(minor, scale) === amount;
  });
export type FundSetting = z.output<typeof fundSetting>;

export const ALL_ACCOUNTS_CARD_TONE = "account-card-brand";

const ACCOUNT_CARD_TONES = [
  "account-card-graphite",
  "account-card-forest",
  "account-card-sand",
  "account-card-ocean",
  "account-card-bronze",
  "account-card-plum",
] as const;

export function accountCardTone(index: number): string {
  return ACCOUNT_CARD_TONES[index % ACCOUNT_CARD_TONES.length];
}

export const ACCOUNT_CAROUSEL_QUERY = "(width < 64rem)";
export const CAROUSEL_SETTLE_MS = 140;

export const ACCOUNT_CARD_SIZE =
  "rounded-account-card h-28 w-account-card shrink-0 snap-start lg:h-40";
export const ACCOUNT_CARD_PADDING = "px-5 py-4";
export const ACCOUNT_CARD_WIDTH = {
  featured: "lg:w-72",
  default: "lg:w-52",
} as const;
export const HOME_COLUMNS =
  "grid min-w-0 gap-5 *:min-w-0 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-10 xl:grid-cols-[minmax(0,1fr)_23rem]";

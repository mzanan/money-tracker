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
  "grid min-w-0 gap-5 *:min-w-0 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-x-10 lg:gap-y-5 xl:grid-cols-[minmax(0,1fr)_23rem]";
export const HOME_SIDE = "lg:col-start-2 lg:row-start-2 lg:p-1";
export const HOME_LIST_COLUMN =
  "grid min-w-0 content-start gap-3 *:min-w-0 lg:contents";
export const HOME_LIST_HEADER =
  "@container lg:col-start-1 lg:row-start-1 lg:pt-1";
export const HOME_LIST_BODY = "min-w-0 lg:col-start-1 lg:row-start-2 lg:pt-1";

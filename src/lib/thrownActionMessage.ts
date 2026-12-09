const NETWORK_FAILURE =
  /failed to fetch|load failed|networkerror|network request failed|network connection was lost/i;

export const OFFLINE_MESSAGE =
  "No internet connection. Check your connection and try again.";
export const NETWORK_MESSAGE =
  "The connection dropped. Check your connection and try again.";
export const SERVER_MESSAGE =
  "Something went wrong on our side. Try again in a moment.";

export function thrownActionMessage(error: unknown, online: boolean): string {
  if (!online) return OFFLINE_MESSAGE;
  if (error instanceof Error && NETWORK_FAILURE.test(error.message)) {
    return NETWORK_MESSAGE;
  }
  return SERVER_MESSAGE;
}

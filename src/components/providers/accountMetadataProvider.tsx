import { AccountCurrenciesProvider } from "@/hooks/useAccountCurrencies";
import { AccountLabelsProvider } from "@/hooks/useAccountLabels";
import { HeldAccountsProvider } from "@/hooks/useHeldAccounts";
import type { AccountMetadata } from "@/lib/data/accounts";

export function AccountMetadataProvider({
  value,
  children,
}: {
  value: AccountMetadata;
  children: React.ReactNode;
}) {
  return (
    <AccountLabelsProvider value={value.labels}>
      <AccountCurrenciesProvider value={value.currencies}>
        <HeldAccountsProvider value={value.held}>
          {children}
        </HeldAccountsProvider>
      </AccountCurrenciesProvider>
    </AccountLabelsProvider>
  );
}

export function submitWithAmounts(submit: () => void) {
  return ({ currentTarget }: { currentTarget: HTMLElement }) => {
    const invalid = currentTarget
      .closest('[role="dialog"]')
      ?.querySelector<HTMLInputElement>(
        "input[data-amount-input]:invalid:not(:disabled)",
      );
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    submit();
  };
}

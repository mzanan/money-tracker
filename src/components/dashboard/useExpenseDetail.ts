import { useRef, useState } from "react";

export function useExpenseDetail() {
  const [selected, open] = useState<string | null>();
  const [highlighted, setHighlighted] = useState<string | null>();
  const previous = useRef<string | null | undefined>(undefined);

  function toggleHighlight(label: string | null) {
    setHighlighted((current) => (current === label ? undefined : label));
  }

  function close() {
    previous.current = selected;
    open(undefined);
  }

  function restoreFocus(
    label: string | null,
    button: HTMLButtonElement | null,
  ) {
    if (button && previous.current === label) {
      previous.current = undefined;
      button.focus({ preventScroll: true });
    }
  }

  return {
    selected,
    open,
    close,
    restoreFocus,
    highlighted,
    toggleHighlight,
  } as const;
}

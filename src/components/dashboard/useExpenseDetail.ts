import { useRef, useState } from "react";

export function useExpenseDetail() {
  const [panel, setPanel] = useState<"all" | "rest" | null>(null);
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

  function dismiss() {
    close();
    setPanel(null);
  }

  function showGroups() {
    if (!panel) setPanel("all");
    close();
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
    panel,
    setPanel,
    dismiss,
    showGroups,
    restoreFocus,
    highlighted,
    toggleHighlight,
  } as const;
}

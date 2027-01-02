export function appendedSeparator(
  inputType: string,
  display: string,
  text: string,
  cursor: number,
) {
  if (inputType !== "insertText" || cursor !== text.length || !display)
    return null;
  if (text === display + ".") return ".";
  if (text === display + ",") return ",";
  return null;
}

export function amountOffset(text: string, position: number, decimal: string) {
  let offset = 0;
  for (const char of text.slice(0, position)) {
    if (/\d/.test(char) || char === decimal) offset++;
  }
  return offset;
}

export function amountCaret(text: string, offset: number, decimal: string) {
  if (offset <= 0) return 0;
  for (let i = 0; i < text.length; i++) {
    if ((/\d/.test(text[i]) || text[i] === decimal) && --offset === 0)
      return i + 1;
  }
  return text.length;
}

interface FieldEdit {
  value: string;
  display: string;
  decimal: string;
  text: string;
  cursor: number;
  data: string | null;
  selection: { start: number; end: number } | null;
  inputType: string;
}

export function readFieldEdit({
  value,
  display,
  decimal,
  text,
  cursor,
  data,
  selection,
  inputType,
}: FieldEdit) {
  const deletion = inputType.startsWith("delete");
  const end = display.length - (text.length - cursor);
  const start = deletion
    ? cursor
    : data
      ? cursor - data.length
      : (selection?.start ?? 0);
  if (
    start < 0 ||
    end < start ||
    text.slice(0, start) !== display.slice(0, start) ||
    text.slice(cursor) !== display.slice(end)
  )
    return null;

  const inserted = text.slice(start, cursor);
  const firstGroup = [...display].findIndex(
    (char) => !/\d/.test(char) && char !== decimal,
  );
  const uncertain =
    !deletion &&
    !data &&
    !selection &&
    firstGroup >= 0 &&
    inserted.startsWith(display.slice(0, firstGroup + 1)) &&
    !/^\d{3}[., \u00a0\u202f]/.test(inserted.slice(firstGroup + 1));
  let from = amountOffset(display, start, decimal);
  let to = amountOffset(display, end, decimal);
  if (
    from === to &&
    end === start + 1 &&
    selection &&
    selection.start === selection.end
  ) {
    if (inputType === "deleteContentBackward" && selection.start === end)
      from--;
    if (inputType === "deleteContentForward" && selection.start === start) to++;
  }
  const prefix = value.slice(0, from);
  const suffix = value.slice(to);
  return {
    raw: prefix + inserted + suffix,
    retainedDecimal: /[.,]/.test(prefix + suffix),
    uncertain,
    cursor: prefix.length + inserted.length,
  };
}

import { expect, it } from "vitest";
import {
  compatibleAmount,
  pastedAmount,
  resolveAmountEdit,
} from "./amountEntry";
import { readFieldEdit } from "./numberEdit";
import { createNumberDisplay } from "./numberFormat";

const { formatEdit, decimal } = createNumberDisplay("dot", "en-US");

function edit(
  previous: string,
  text: string,
  cursor: number,
  data: string | null,
  scale: number,
  bulk: boolean,
  literal = false,
  typedSeparator = false,
) {
  const formatted = literal ? null : formatEdit(previous);
  const input = formatted
    ? readFieldEdit({
        value: previous,
        display: formatted,
        decimal,
        text,
        cursor,
        data,
        selection: null,
        inputType: bulk
          ? "insertFromPaste"
          : data
            ? "insertText"
            : "deleteContentBackward",
      })
    : { raw: text, cursor, uncertain: false };
  if (!input) throw new Error("Unexpected input range");
  return resolveAmountEdit({ ...input, bulk }, scale, typedSeparator);
}

it.each([
  ["12,90", 2, "12.90"],
  ["12.90", 2, "12.90"],
  ["1.234,56", 2, "1234.56"],
  ["1,234.56", 2, "1234.56"],
  ["1 234 567,89", 2, "1234567.89"],
  ["1\u202f000,1", 2, "1000.1"],
  ["50.000", 0, "50000"],
  ["50,000", 0, "50000"],
  ["250.000.000", 0, "250000000"],
  ["0.123456", 6, "0.123456"],
  ["1.250,123456", 6, "1250.123456"],
  [",25", 2, "0.25"],
  ["", 2, ""],
  ["1.2.3", 2, null],
  ["1,23,000", 2, null],
  ["1.234", 6, null],
  ["1,234", 2, null],
  ["1.234", 2, null],
  ["12,90", 0, null],
  ["1234.567", 2, null],
  ["1,234.567", 2, null],
  ["3.000.45", 2, null],
  ["2.00 USD 50", 2, null],
  ["12 34", 2, null],
  ["-12.90", 2, null],
  ["1e5", 2, null],
  ["9007199254740993", 0, null],
  ["90071992547409.92", 2, null],
  ["50 000 000", 0, "50000000"],
  ["1.0000001", 6, null],
] as const)(
  "reads %s at scale %i without discarding digits",
  (text, scale, expected) => {
    expect(pastedAmount(text, scale)).toBe(expected);
  },
);

it("keeps automatic grouping separate from the comma just typed", () => {
  expect(edit("1234", "1,234,", 6, ",", 2, false)).toMatchObject({
    value: "1234.",
    cursor: 5,
    draft: { text: "1234,", value: "1234.", literal: false },
  });
  expect(edit("1234.", "1,234.9", 7, "9", 2, false).value).toBe("1234.9");
  expect(edit("1234", "1,2345", 6, "5", 2, false).value).toBe("12345");
  expect(edit("1234", "1,24", 3, null, 2, false)).toMatchObject({
    value: "124",
    draft: null,
    cursor: 2,
  });
  expect(edit("12.90", "12.903", 6, "3", 2, false).value).toBeNull();
  expect(edit("12", "12,", 3, ",", 0, false).value).toBeNull();
  expect(edit("1234", "1,234.50", 8, null, 2, true).value).toBe("1234.50");
});

it.each([
  ["250.000.000", 0, "250000000"],
  ["1,234.56", 2, "1234.56"],
  ["1.234,56", 2, "1234.56"],
  ["12,90", 2, "12.90"],
  ["1,234", 2, null],
  ["12,9", 0, null],
  ["0,000001", 6, "0.000001"],
  ["1,234,567.89", 2, "1234567.89"],
  ["12.0000019", 6, null],
] as const)(
  "keeps typed separators in %s distinct from formatting",
  (text, scale, expected) => {
    let source = "";
    let value: string | null = "";
    let literal = false;
    let typedSeparator = false;
    for (const char of text) {
      const next = (literal ? source : (formatEdit(source) ?? source)) + char;
      const result = edit(
        source,
        next,
        next.length,
        char,
        scale,
        false,
        literal,
        typedSeparator,
      );
      typedSeparator = !!result.draft && !result.draft.literal;
      value = result.value;
      literal = result.draft?.literal ?? false;
      source = result.draft?.text ?? value ?? "";
    }
    expect(value).toBe(expected);
  },
);

it.each([
  ["1234", "1,56", 4, "56", 2, "156", 3],
  ["1234", "1,2345", 6, "5", 6, "12345", 5],
  ["1234", "1,234,56", 8, ",56", 2, "1234.56", 7],
  ["1234.50", "1,56.50", 4, "56", 2, "156.50", 3],
  ["1234567", "1,89,567", 4, "89", 0, "189567", 3],
  ["1234", "1,56", 4, "1,56", 2, "1.56", 4],
  ["1234", "1,234", 5, "1,234", 2, null, 5],
  ["1234", "1,56", 4, null, 2, null, 4],
] as const)(
  "replaces part of %s with %s without reinterpreting automatic groups",
  (previous, text, cursor, inserted, scale, value, position) => {
    expect(edit(previous, text, cursor, inserted, scale, true)).toMatchObject({
      value,
      cursor: position,
    });
  },
);

it("keeps a user-entered comma when replacing fractional digits", () => {
  expect(edit("1.23", "1,56", 4, "56", 2, true, true).value).toBe("1.56");
});

it("restores an incompatible amount only when its full precision fits again", () => {
  const original = "12.345678";
  expect(compatibleAmount(original, 2)).toBe("");
  expect(compatibleAmount("", 0, original)).toBe("");
  expect(compatibleAmount("", 6, original)).toBe(original);
  expect(compatibleAmount("12.34", 6, original)).toBe("12.34");
  expect(compatibleAmount("", 6)).toBe("");
});

it("preserves all unselected digits when pasting inside a grouped amount", () => {
  const digits = "123456789";
  const formatted = formatEdit(digits)!;
  for (let start = 0; start < formatted.length; start++) {
    for (let end = start; end <= formatted.length; end++) {
      const text = formatted.slice(0, start) + "56" + formatted.slice(end);
      const expected = text.replaceAll(",", "");
      expect(edit(digits, text, start + 2, "56", 2, true).value).toBe(expected);
    }
  }
});

it.each([
  ["1234", "1234", 2, "deleteContentBackward", "234", 0],
  ["1234", "1234", 1, "deleteContentForward", "134", 1],
  ["1234567.89", "1,234567.89", 6, "deleteContentBackward", "123567.89", 3],
  ["1234567.89", "1,234567.89", 5, "deleteContentForward", "123467.89", 4],
  ["1000.90", "1000.90", 2, "deleteContentBackward", "0.90", 0],
] as const)(
  "deletes one adjacent digit without requiring a key event for %s",
  (previous, text, caret, inputType, value, cursor) => {
    const input = readFieldEdit({
      value: previous,
      display: formatEdit(previous)!,
      decimal,
      text,
      cursor: inputType === "deleteContentBackward" ? caret - 1 : caret,
      data: null,
      selection: { start: caret, end: caret },
      inputType,
    });
    expect(input).not.toBeNull();
    expect(resolveAmountEdit({ ...input!, bulk: false }, 2)).toMatchObject({
      value,
      cursor,
    });
  },
);

it("does not delete extra digits for selections, cuts or ordinary edits", () => {
  const base = {
    value: "1234",
    display: "1,234",
    decimal,
    text: "1234",
    cursor: 1,
    data: null,
    inputType: "deleteContentBackward",
  };
  expect(readFieldEdit({ ...base, selection: null })?.raw).toBe("1234");
  expect(
    readFieldEdit({
      ...base,
      inputType: "deleteByCut",
      selection: { start: 1, end: 2 },
    })?.raw,
  ).toBe("1234");
  expect(
    readFieldEdit({
      ...base,
      text: "1,24",
      cursor: 3,
      selection: { start: 4, end: 4 },
    })?.raw,
  ).toBe("124");
  expect(
    readFieldEdit({ ...base, text: "134", selection: { start: 3, end: 3 } })
      ?.raw,
  ).toBe("134");
});

it.each(["1,456.78", "1,456.7", "1.234,5", "1,234,5"])(
  "never regroups an existing decimal during correction of %s",
  (raw) => {
    const input = {
      raw,
      cursor: raw.length,
      bulk: false,
      uncertain: false,
      retainedDecimal: true,
    };
    expect(resolveAmountEdit(input, 2)).toMatchObject({
      value: null,
      protectDecimal: true,
    });
    expect(
      resolveAmountEdit({ ...input, raw: "1,56", cursor: 4 }, 2).value,
    ).toBe("1.56");
  },
);

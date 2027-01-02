import { describe, expect, it } from "vitest";

import { pastedAmount, typedAmount, resolveAmountEdit } from "./amountEntry";
import { flowDraftOf } from "./flowDraft";
import {
  amountCaret,
  amountOffset,
  appendedSeparator,
  readFieldEdit,
} from "./numberEdit";
import { createNumberDisplay } from "./numberFormat";

describe("reopening a saved amount", () => {
  it.each([
    ["comma", "en-US", "1.234,56"],
    ["dot", "es-AR", "1,234.56"],
    ["auto", "es-AR", "1.234,56"],
    ["auto", "fr-FR", "1\u202f234,56"],
  ] as const)(
    "keeps %s in %s when replacing cents",
    (preference, language, display) => {
      const { formatEdit, decimal } = createNumberDisplay(preference, language);
      const { amount: value } = flowDraftOf({
        kind: "expense",
        amount: 1234.56,
        currency: "USD",
      });
      expect(formatEdit(value)).toBe(display);
      const edit = readFieldEdit({
        value,
        display,
        decimal,
        text: display.slice(0, -2) + "90",
        cursor: 8,
        data: null,
        selection: { start: 6, end: 8 },
        inputType: "insertFromPaste",
      });
      expect(edit).toEqual({
        raw: "1234.90",
        cursor: 7,
        uncertain: false,
        retainedDecimal: true,
      });
      expect(pastedAmount(edit!.raw, 2)).toBe("1234.90");
      expect(formatEdit(edit!.raw)).toBe(display.slice(0, -2) + "90");
    },
  );

  it.each([
    [12.9, "USD", "12,90"],
    [50000, "VND", "50.000"],
    [1234.123456, "USDT", "1.234,123456"],
  ] as const)("preserves %s %s", (amount, currency, expected) => {
    const { formatEdit } = createNumberDisplay("comma", "en-US");
    expect(
      formatEdit(flowDraftOf({ kind: "expense", amount, currency }).amount),
    ).toBe(expected);
  });

  it("keeps the decimal while typing without reinterpreting a pasted group", () => {
    const { formatEdit } = createNumberDisplay("comma", "en-US");
    expect(formatEdit("1234.")).toBe("1.234,");
    expect(formatEdit("1234.00")).toBe("1.234,00");
    expect(formatEdit("1234,00")).toBe("1.234,00");
    expect(formatEdit("1,234.56")).toBeNull();
    expect(typedAmount("12,90", 2)).toBe(typedAmount("12.90", 2));
    expect(pastedAmount("1.234,56", 2)).toBe("1234.56");
    expect(pastedAmount("1,234.56", 2)).toBe("1234.56");
    expect(pastedAmount("1.234", 2)).toBeNull();
    expect(typedAmount("12.903", 2)).toBeNull();
  });
});

describe("editing next to group separators", () => {
  const base = {
    value: "1234.56",
    display: "1.234,56",
    decimal: ",",
    text: "1234,56",
    cursor: 1,
    data: null,
  };

  it.each([
    ["deleteContentBackward", 2, 2, "234.56", 0],
    ["deleteContentForward", 1, 1, "134.56", 1],
    ["deleteContentBackward", 1, 2, "1234.56", 1],
    ["deleteByCut", 1, 2, "1234.56", 1],
  ] as const)(
    "handles %s with selection %d–%d",
    (inputType, start, end, raw, cursor) => {
      expect(
        readFieldEdit({ ...base, inputType, selection: { start, end } }),
      ).toEqual({ raw, cursor, uncertain: false, retainedDecimal: true });
    },
  );

  it.each([null, "456,78"])(
    "keeps the existing decimal when pasting with data %s",
    (data) => {
      const input = {
        value: "1.23",
        display: "1,23",
        decimal: ",",
        selection: { start: 2, end: 4 },
        inputType: "insertFromPaste",
      };
      const bad = readFieldEdit({
        ...input,
        text: "1,456,78",
        cursor: 8,
        data,
      });
      expect(resolveAmountEdit({ ...bad!, bulk: true }, 2).value).toBeNull();
      const valid = readFieldEdit({
        ...input,
        text: "1,234",
        cursor: 5,
        data: data && "234",
      });
      expect(resolveAmountEdit({ ...valid!, bulk: true }, 6).value).toBe(
        "1.234",
      );
      expect(resolveAmountEdit({ ...valid!, bulk: true }, 2).value).toBeNull();
    },
  );

  it("does not guess when the browser omits the replaced range", () => {
    expect(
      readFieldEdit({
        ...base,
        text: "1.56",
        cursor: 4,
        inputType: "insertFromPaste",
        selection: null,
      })?.uncertain,
    ).toBe(true);
  });

  it.each(["es-AR", "en-US", "fr-FR", "en-IN", "de-CH"])(
    "maps cursors through grouping in %s",
    (language) => {
      const { formatEdit, decimal } = createNumberDisplay("auto", language);
      const value = "12345678.90";
      const display = formatEdit(value)!;
      for (let index = 0; index <= value.length; index++) {
        const position = amountCaret(display, index, decimal);
        expect(amountOffset(display, position, decimal)).toBe(index);
        const edit = readFieldEdit({
          value,
          display,
          decimal,
          text: display.slice(0, position) + "5" + display.slice(position),
          cursor: position + 1,
          data: "5",
          inputType: "insertText",
          selection: { start: position, end: position },
        });
        expect(edit?.raw).toBe(
          value.slice(0, index) + "5" + value.slice(index),
        );
      }
    },
  );
});

describe("keyboards that omit input data", () => {
  it.each([".", ","])(
    "accepts an appended %s while entering cents",
    (separator) => {
      const text = "4" + separator;
      const data = appendedSeparator("insertText", "4", text, 2);
      const edit = readFieldEdit({
        value: "4",
        display: "4",
        decimal: ".",
        text,
        cursor: 2,
        data,
        selection: null,
        inputType: "insertText",
      });
      const input = { ...edit!, bulk: !data };
      expect(resolveAmountEdit(input, 2).value).toBe("4.");
      expect(resolveAmountEdit(input, 0).value).toBeNull();
    },
  );

  it.each([
    ["insertFromPaste", "4", "4.", 2],
    ["insertFromDrop", "4", "4,", 2],
    ["insertText", "4", "4.123", 5],
    ["insertText", "4", "5,", 2],
    ["insertText", "4", "4.", 1],
  ] as const)("leaves %s of %s to %s alone", (type, before, after, cursor) => {
    expect(appendedSeparator(type, before, after, cursor)).toBeNull();
  });
});

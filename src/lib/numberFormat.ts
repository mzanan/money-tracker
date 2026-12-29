import { formatMoney, type FormatOptions } from "@/lib/currency";

export const NUMBER_FORMATS = ["auto", "dot", "comma"] as const;

export type NumberFormat = (typeof NUMBER_FORMATS)[number];

export function numberFormatPreference(value?: string | null): NumberFormat {
  return NUMBER_FORMATS.find((format) => format === value) ?? "auto";
}

export function createNumberDisplay(
  preference: NumberFormat,
  language: string,
) {
  const locale =
    preference === "auto"
      ? language
      : preference === "comma"
        ? "de-DE"
        : "en-US";
  const numbers = new Intl.NumberFormat(locale, { numberingSystem: "latn" });
  const decimal =
    numbers.formatToParts(1.5).find((part) => part.type === "decimal")?.value ??
    ".";

  function formatDigits(digits: string) {
    const [whole, fraction] = digits.split(".");
    const integer = numbers.format(BigInt(whole.replaceAll(",", "")));
    return fraction === undefined ? integer : integer + decimal + fraction;
  }

  function formatEdit(value: string) {
    if (!/^(?:0|[1-9]\d*)(?:[.,]\d*)?$/.test(value)) return null;
    return formatDigits(value.replace(",", "."));
  }

  const group = numbers
    .formatToParts(1234567)
    .find((part) => part.type === "group")?.value;

  function normalizePaste(input: string) {
    const text = input.trim();
    if (!group || !text.includes(group)) return input;
    if (
      (group === "." || group === ",") &&
      !text.includes(decimal) &&
      text.split(group).length === 2
    )
      return input;
    const candidate = text.replaceAll(group, "").replace(decimal, ".");
    return formatEdit(candidate) === text ? candidate : input;
  }

  function display(text: string) {
    const label = text.indexOf(" on hold · ");
    const amount = label === -1 ? text : text.slice(0, label);
    return (
      amount.replace(/\d+(?:,\d{3})*(?:\.\d+)?/g, formatDigits) +
      text.slice(amount.length)
    );
  }

  function money(amount: number, currency: string, options?: FormatOptions) {
    return display(formatMoney(amount, currency, options));
  }

  return {
    display,
    money,
    example: formatDigits("1234.56"),
    decimal,
    formatEdit,
    normalizePaste,
  };
}

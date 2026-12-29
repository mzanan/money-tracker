import { toMinor } from "./ledger/amounts";

function canonicalAmount(raw: string, scale: number): string | null {
  if (!raw) return "";
  if (!/^\d*\.?\d*$/.test(raw)) return null;
  const [whole, fraction] = raw.split(".");
  if (fraction !== undefined && (!scale || fraction.length > scale))
    return null;
  const integer = whole.replace(/^0+(?=\d)/, "") || "0";
  const normalized =
    fraction === undefined ? integer : integer + "." + fraction;
  const exact = Number(integer + (fraction ?? "").padEnd(scale, "0"));
  if (
    !Number.isSafeInteger(exact) ||
    toMinor(Number(normalized), scale) !== exact
  )
    return null;
  return normalized;
}

export function compatibleAmount(
  value: string,
  scale: number,
  suspended?: string,
): string {
  const candidate = value || suspended || "";
  return canonicalAmount(candidate, scale) === null ? "" : candidate;
}

export function pastedAmount(input: string, scale: number): string | null {
  const text = input.trim().replace(/[\u00a0\u202f]/g, " ");
  if (!text) return "";
  const groups = /^[1-9]\d{0,2}([., ])\d{3}(?:\1\d{3})*(?:([.,])\d+)?$/;
  const match = groups.exec(text);
  if (match) {
    const [, group, decimal] = match;
    if (group === decimal) return null;
    const ambiguous =
      !decimal && text.split(group).length === 2 && group !== " ";
    if (ambiguous && scale > 0) return null;
    return canonicalAmount(text.replaceAll(group, "").replace(",", "."), scale);
  }
  if (!/^(?:\d+|\d*[.,]\d+)$/.test(text)) return null;
  return canonicalAmount(text.replace(",", "."), scale);
}

export function typedAmount(text: string, scale: number) {
  if (/^\d*[.,]\d*$/.test(text) && scale > 0) {
    return canonicalAmount(text.replace(",", "."), scale);
  }
  return pastedAmount(text, scale);
}

export function resolveAmountEdit(
  {
    raw,
    cursor,
    bulk,
    uncertain,
    retainedDecimal,
  }: {
    raw: string;
    cursor: number;
    bulk: boolean;
    uncertain: boolean;
    retainedDecimal?: boolean;
  },
  decimals: number,
  typedSeparator = false,
) {
  const protectDecimal = !!retainedDecimal && (bulk || !typedSeparator);
  let value: string | null;
  if (uncertain) value = null;
  else if (protectDecimal)
    value = canonicalAmount(raw.replace(",", "."), decimals);
  else value = bulk ? pastedAmount(raw, decimals) : typedAmount(raw, decimals);

  const explicitSeparator =
    !protectDecimal && /[.,]/.test(raw) && raw.replace(",", ".") === value;
  const groupedInteger = !decimals && /[., ]/.test(raw);
  const keep =
    value === null || (!bulk && (explicitSeparator || groupedInteger));
  return {
    value,
    protectDecimal,
    draft: keep ? { text: raw, value, literal: bulk || groupedInteger } : null,
    cursor:
      value === null || (keep && groupedInteger)
        ? cursor
        : Math.max(0, value.length - (raw.length - cursor)),
  };
}

import { z } from "zod";

export type Money = number & { readonly __money: unique symbol };

export const moneySchema = z.number().int().nonnegative();

export function asMoney(value: number): Money {
  const parsed = moneySchema.parse(value);
  return parsed as Money;
}

export function fromDecimalString(value: string): Money {
  const normalized = value.trim().replace(/,/g, "");
  if (!/^(?:\d+|\d*\.\d+)$/.test(normalized)) {
    throw new Error("Invalid money decimal string");
  }

  const [wholePart = "0", fractionPart = ""] = normalized.split(".");
  const whole = BigInt(wholePart || "0");
  const paddedFraction = `${fractionPart}000`;
  const cents = Number(paddedFraction.slice(0, 2));
  const roundDigit = Number(paddedFraction[2] ?? "0");
  const centavos = whole * 100n + BigInt(cents + (roundDigit >= 5 ? 1 : 0));

  if (centavos > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Money value exceeds safe integer range");
  }

  return asMoney(Number(centavos));
}

export function toDecimalString(value: Money | number): string {
  const centavos = asMoney(value);
  const whole = Math.trunc(centavos / 100);
  const cents = Math.abs(centavos % 100).toString().padStart(2, "0");
  return `${whole}.${cents}`;
}

export function add(...values: Array<Money | number>): Money {
  return asMoney(values.reduce((sum, value) => sum + asMoney(value), 0));
}

export function sub(value: Money | number, ...deductions: Array<Money | number>): Money {
  const result = deductions.reduce((remaining, deduction) => remaining - asMoney(deduction), asMoney(value));
  return asMoney(result);
}

export function mul(value: Money | number, multiplier: number): Money {
  if (!Number.isFinite(multiplier) || multiplier < 0) {
    throw new Error("Money multiplier must be a finite non-negative number");
  }
  return asMoney(Math.round(asMoney(value) * multiplier));
}

export function applyPercent(value: Money | number, percent: number): Money {
  if (!Number.isFinite(percent) || percent < 0) {
    throw new Error("Percent must be a finite non-negative number");
  }
  return asMoney(Math.round((asMoney(value) * percent) / 100));
}


export function splitEvenly(value: Money | number, parts: number): Money[] {
  if (!Number.isInteger(parts) || parts <= 0) {
    throw new Error("Split parts must be a positive integer");
  }

  const centavos = asMoney(value);
  const base = Math.floor(centavos / parts);
  const remainder = centavos % parts;
  return Array.from({ length: parts }, (_, index) => asMoney(base + (index < remainder ? 1 : 0)));
}

export function format(value: Money | number, locale = "en-PH", currency = "PHP"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(asMoney(value) / 100);
}

/**
 * Format a Money value (integer centavos) as a decimal peso string with
 * thousands separators and exactly two fraction digits, but WITHOUT a
 * currency symbol. Use this in table cells whose column header already
 * indicates the currency (e.g. "Amount (₱)"), or when a ₱ glyph is rendered
 * separately in the surrounding markup. For values that should include the
 * "₱" prefix, use `format` from this module or `formatCurrency` from
 * `@/lib/utils` instead.
 */
export function formatPesos(value: Money | number, locale = "en-PH"): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(asMoney(value) / 100);
}


export function fromDecimal(value: number): Money {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("Money decimal value must be a finite non-negative number");
  }
  return fromDecimalString(value.toFixed(3));
}

export function moneyField(options: { required?: boolean; default?: number } = {}) {
  return {
    type: Number,
    required: options.required,
    default: options.default,
    min: 0,
    validate: {
      validator: Number.isInteger,
      message: "Money values must be integer centavos",
    },
  };
}

export function legacyDecimalToCentavos(value: number): Money {
  return fromDecimalString(String(value));
}

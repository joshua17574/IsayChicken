import { describe, expect, it } from "vitest";

import {
  add,
  applyPercent,
  format,
  formatPesos,
  fromDecimalString,
  mul,
  splitEvenly,
  sub,
  toDecimalString,
} from "@/lib/money";

describe("money helpers", () => {
  it("parses decimal strings to integer centavos with half-up rounding", () => {
    expect(fromDecimalString("0")).toBe(0);
    expect(fromDecimalString("1")).toBe(100);
    expect(fromDecimalString("1.2")).toBe(120);
    expect(fromDecimalString("1.234")).toBe(123);
    expect(fromDecimalString("1.235")).toBe(124);
    expect(fromDecimalString("1,234.565")).toBe(123_457);
  });

  it("formats centavos as decimal and localized currency", () => {
    const money = fromDecimalString("1234.5");

    expect(toDecimalString(money)).toBe("1234.50");
    expect(format(money, "en-PH", "PHP")).toBe("₱1,234.50");
  });

  it("uses integer arithmetic for add/sub/mul", () => {
    const subtotal = add(fromDecimalString("99.99"), fromDecimalString("49.50"));
    const doubled = mul(fromDecimalString("12.34"), 2);

    expect(sub(subtotal, fromDecimalString("0.49"))).toBe(14_900);
    expect(doubled).toBe(2_468);
  });

  it("rounds percentage discounts and tax on centavos", () => {
    expect(applyPercent(fromDecimalString("99.99"), 12)).toBe(1_200);
    expect(applyPercent(fromDecimalString("29.97"), 12.5)).toBe(375);
  });

  it("splits uneven payments without dropping a centavo", () => {
    expect(splitEvenly(fromDecimalString("100.00"), 3)).toEqual([
      3_334,
      3_333,
      3_333,
    ]);
  });

  it("formats centavos as decimal pesos with thousands separators and no currency symbol", () => {
    expect(formatPesos(0)).toBe("0.00");
    expect(formatPesos(50)).toBe("0.50");
    expect(formatPesos(10_000)).toBe("100.00");
    expect(formatPesos(12_345)).toBe("123.45");
    expect(formatPesos(100_050)).toBe("1,000.50");
    expect(formatPesos(123_456_789)).toBe("1,234,567.89");
    expect(formatPesos(12_345)).not.toMatch(/[₱$€¥]/);
  });
});

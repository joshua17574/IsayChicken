import { describe, expect, it } from "vitest";

import { moneyInputOrZero } from "@/components/pos/pos-utils";
import { asMoney, fromDecimalString } from "@/lib/money";

describe("moneyInputOrZero", () => {
  it("returns zero centavos for blank or whitespace-only input", () => {
    expect(moneyInputOrZero("")).toBe(asMoney(0));
    expect(moneyInputOrZero("   ")).toBe(asMoney(0));
  });

  it("parses a valid decimal string into centavos", () => {
    expect(moneyInputOrZero("12.34")).toBe(fromDecimalString("12.34"));
    expect(moneyInputOrZero(" 99.50 ")).toBe(fromDecimalString("99.50"));
  });

  it("falls back to zero when the value is not parseable", () => {
    expect(moneyInputOrZero("not-a-number")).toBe(asMoney(0));
    expect(moneyInputOrZero("-12.00")).toBe(asMoney(0));
    expect(moneyInputOrZero("12.")).toBe(asMoney(0));
  });
});

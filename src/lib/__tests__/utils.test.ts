import { describe, it, expect } from "vitest";
import {
  cn,
  formatCurrency,
  formatDate,
  formatShortDate,
  generateOrderNumber,
  startOfDay,
  endOfDay,
} from "../utils";

describe("cn", () => {
  it("merges class names", () => {
    expect(cn("a", "b")).toBe("a b");
  });

  it("deduplicates conflicting tailwind classes (tw-merge)", () => {
    // tw-merge keeps the last conflicting class
    expect(cn("p-2", "p-4")).toBe("p-4");
  });

  it("handles conditional class names from clsx", () => {
    expect(cn("a", false && "b", "c", null, undefined)).toBe("a c");
  });
});

describe("formatCurrency", () => {
  it("formats positive numbers as PHP currency", () => {
    const result = formatCurrency(1234.5);
    // Intl formatting can vary slightly between Node versions; assert key parts.
    expect(result).toMatch(/1,234\.50/);
    // Either "₱" symbol or "PHP" prefix depending on ICU locale data.
    expect(result).toMatch(/₱|PHP/);
  });

  it("formats zero", () => {
    expect(formatCurrency(0)).toMatch(/0\.00/);
  });

  it("formats negative values (refunds)", () => {
    const result = formatCurrency(-50);
    expect(result).toMatch(/50\.00/);
    expect(result).toMatch(/-|\(/); // negative sign or accounting parens
  });

  it("returns a safe fallback for non-finite values", () => {
    expect(formatCurrency(NaN)).toBe("₱0.00");
    expect(formatCurrency(Infinity)).toBe("₱0.00");
    expect(formatCurrency(-Infinity)).toBe("₱0.00");
  });

  it("rounds to 2 decimal places", () => {
    expect(formatCurrency(1.005)).toMatch(/1\.\d{2}/);
    expect(formatCurrency(99.999)).toMatch(/100\.00/);
  });
});

describe("formatDate", () => {
  it("formats a Date object", () => {
    const result = formatDate(new Date("2026-05-14T12:34:00Z"));
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("accepts ISO strings", () => {
    expect(() => formatDate("2026-01-01T00:00:00Z")).not.toThrow();
  });

  it("accepts numeric timestamps", () => {
    expect(() => formatDate(Date.now())).not.toThrow();
  });
});

describe("formatShortDate", () => {
  it("returns a date-only string (no time component)", () => {
    const result = formatShortDate(new Date("2026-05-14T12:34:00Z"));
    expect(result).not.toMatch(/:/); // no time separator
  });
});

describe("generateOrderNumber", () => {
  it("matches the ISF-YYMMDD-#### format", () => {
    const num = generateOrderNumber();
    expect(num).toMatch(/^ISF-\d{6}-\d{4}$/);
  });

  it("encodes today's date in the prefix", () => {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const num = generateOrderNumber();
    expect(num.startsWith(`ISF-${yy}${mm}${dd}-`)).toBe(true);
  });

  it("produces different numbers on repeated calls (statistically)", () => {
    const set = new Set(
      Array.from({ length: 50 }, () => generateOrderNumber()),
    );
    // Random 4-digit suffix => almost certainly all unique in 50 draws.
    expect(set.size).toBeGreaterThan(45);
  });
});

describe("startOfDay / endOfDay", () => {
  const sample = new Date("2026-05-14T10:30:45.123Z");

  it("startOfDay zeroes the time component", () => {
    const result = startOfDay(sample);
    expect(result.getHours()).toBe(0);
    expect(result.getMinutes()).toBe(0);
    expect(result.getSeconds()).toBe(0);
    expect(result.getMilliseconds()).toBe(0);
  });

  it("endOfDay maxes the time component", () => {
    const result = endOfDay(sample);
    expect(result.getHours()).toBe(23);
    expect(result.getMinutes()).toBe(59);
    expect(result.getSeconds()).toBe(59);
    expect(result.getMilliseconds()).toBe(999);
  });

  it("does not mutate the input date", () => {
    const original = new Date(sample);
    startOfDay(sample);
    endOfDay(sample);
    expect(sample.getTime()).toBe(original.getTime());
  });

  it("uses the current date when called without args", () => {
    const s = startOfDay();
    const e = endOfDay();
    expect(s.getHours()).toBe(0);
    expect(e.getHours()).toBe(23);
    // Same calendar day
    expect(s.toDateString()).toBe(e.toDateString());
  });

  it("endOfDay is strictly after startOfDay for the same input", () => {
    expect(endOfDay(sample).getTime()).toBeGreaterThan(
      startOfDay(sample).getTime(),
    );
  });
});

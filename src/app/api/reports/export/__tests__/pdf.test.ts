/**
 * Regression tests for the hand-rolled PDF generator in the report export
 * route. The previous implementation silently dropped everything after the
 * 55th line, which made bulk CSV/PDF exports useless. These tests pin down
 * the new multi-page behavior so a future refactor can't regress it.
 */
import { describe, expect, it } from "vitest";

import { createPdf } from "@/app/api/reports/export/pdf";

function countMatches(haystack: string, needle: string): number {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

describe("createPdf", () => {
  it("emits a single page when the line count fits", () => {
    const pdf = createPdf(["Header", "Row 1", "Row 2"]);

    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("/Count 1");
    expect(countMatches(pdf, "/Type /Page ")).toBe(1);
    expect(pdf.endsWith("%%EOF")).toBe(true);
  });

  it("paginates 56 lines across two pages instead of truncating", () => {
    // 55 lines fits on the first page; the 56th forces a second page.
    const lines = Array.from({ length: 56 }, (_, i) => `Row ${i + 1}`);

    const pdf = createPdf(lines);

    expect(pdf).toContain("/Count 2");
    expect(countMatches(pdf, "/Type /Page ")).toBe(2);
    // The previously-dropped final row must now appear in the document body.
    expect(pdf).toContain("(Row 56)");
  });

  it("paginates 200+ lines into the expected number of pages", () => {
    const lines = Array.from({ length: 220 }, (_, i) => `Row ${i + 1}`);

    const pdf = createPdf(lines);

    // ceil(220 / 55) === 4
    expect(pdf).toContain("/Count 4");
    expect(countMatches(pdf, "/Type /Page ")).toBe(4);
    expect(pdf).toContain("(Row 1)");
    expect(pdf).toContain("(Row 55)");
    expect(pdf).toContain("(Row 56)");
    expect(pdf).toContain("(Row 220)");
  });

  it("escapes PDF-significant characters in line content", () => {
    const pdf = createPdf(["Order (special) line \\ break"]);
    expect(pdf).toContain("Order \\(special\\) line \\\\ break");
  });

  it("still emits a valid document when given zero lines", () => {
    const pdf = createPdf([]);

    expect(pdf.startsWith("%PDF-1.4")).toBe(true);
    expect(pdf).toContain("/Count 1");
    expect(pdf.endsWith("%%EOF")).toBe(true);
  });

  it("preserves xref / trailer structure as pages grow", () => {
    const small = createPdf(Array.from({ length: 5 }, (_, i) => `r${i}`));
    const large = createPdf(Array.from({ length: 200 }, (_, i) => `r${i}`));

    for (const pdf of [small, large]) {
      expect(pdf).toMatch(/xref\n0 \d+\n/);
      expect(pdf).toMatch(/trailer\n<< \/Size \d+ \/Root 1 0 R >>/);
      expect(pdf).toMatch(/startxref\n\d+\n%%EOF$/);
    }
  });
});

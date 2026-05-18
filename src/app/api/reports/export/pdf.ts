/**
 * Hand-rolled multi-page PDF emitter for report exports.
 *
 * The previous single-page implementation silently dropped every line past
 * the 55th. This module paginates the input across as many pages as needed
 * so a 10,000-row export actually contains 10,000 rows.
 *
 * The output is a minimal PDF 1.4 document (catalog + pages + shared font +
 * one page object and contents stream per page). It is intentionally small
 * and self-contained — we don't pull in a PDF library because the consumer
 * only needs plain monospaced text.
 */

function pdfText(value: unknown): string {
  return String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

// Page geometry: 612pt × 792pt (US Letter), 40pt left margin, 760pt top,
// 13pt leading, 10pt font. We stop the first line below 40pt of bottom
// margin, which fits 55 lines per page.
const PDF_LINES_PER_PAGE = 55;

function buildPageStream(lines: string[]): string {
  const text = lines.map((line) => `(${pdfText(line)}) Tj T*`).join("\n");
  return `BT\n/F1 10 Tf\n13 TL\n40 760 Td\n${text}\nET`;
}

export function createPdf(lines: string[]): string {
  const safeLines = lines.length > 0 ? lines : [""];
  const pages: string[][] = [];
  for (let i = 0; i < safeLines.length; i += PDF_LINES_PER_PAGE) {
    pages.push(safeLines.slice(i, i + PDF_LINES_PER_PAGE));
  }

  // Object layout (1-indexed):
  //   1: Catalog
  //   2: Pages (parent)
  //   3: Font (shared)
  //   4..4+N-1: one Page object per page
  //   4+N..4+2N-1: one Contents stream per page
  const fontObjId = 3;
  const firstPageId = 4;
  const firstContentId = firstPageId + pages.length;
  const kids = pages.map((_, i) => `${firstPageId + i} 0 R`).join(" ");

  const objects: string[] = [];
  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\nendobj\n`,
  );
  objects.push(
    `${fontObjId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
  );
  pages.forEach((_, i) => {
    const pageId = firstPageId + i;
    const contentsId = firstContentId + i;
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontObjId} 0 R >> >> /Contents ${contentsId} 0 R >>\nendobj\n`,
    );
  });
  pages.forEach((pageLines, i) => {
    const contentsId = firstContentId + i;
    const stream = buildPageStream(pageLines);
    objects.push(
      `${contentsId} 0 obj\n<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream\nendobj\n`,
    );
  });

  let body = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body));
    body += obj;
  }
  const xrefAt = Buffer.byteLength(body);
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    body += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;
  return body;
}

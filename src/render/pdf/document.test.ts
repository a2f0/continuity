import { describe, expect, test } from "bun:test";
import { hexRgb, PdfDocument } from "./document";

export function assertValidPdfStructure(
  bytes: Uint8Array,
  expectedPages: number,
): void {
  // Strictly 7-bit ASCII (every byte < 0x80 and no NUL bytes).
  for (const byte of bytes) {
    expect(byte).toBeGreaterThan(0);
    expect(byte).toBeLessThan(0x80);
  }
  const text = new TextDecoder("ascii").decode(bytes);
  expect(text.startsWith("%PDF-1.4\n")).toBe(true);
  expect(text.endsWith("%%EOF\n")).toBe(true);
  expect(text).toContain(`/Count ${expectedPages}`);

  // Verify startxref points at the exact xref table offset.
  const startxrefMatch = /startxref\n(\d+)\n%%EOF\n$/u.exec(text);
  expect(startxrefMatch).not.toBeNull();
  const xrefOffset = Number(startxrefMatch?.[1]);
  expect(text.slice(xrefOffset, xrefOffset + 5)).toBe("xref\n");

  // Parse xref entries and verify every object offset points at `N 0 obj\n`.
  const xrefHeader = /^xref\n0 (\d+)\n/u.exec(text.slice(xrefOffset));
  expect(xrefHeader).not.toBeNull();
  const totalObjects = Number(xrefHeader?.[1]);
  const trailerOffset = text.indexOf("\ntrailer\n", xrefOffset);
  const tableLines = text
    .slice(xrefOffset + (xrefHeader?.[0].length ?? 0), trailerOffset)
    .split("\n");
  expect(tableLines).toHaveLength(totalObjects);
  expect(tableLines[0]).toBe("0000000000 65535 f ");
  for (let id = 1; id < totalObjects; id += 1) {
    const entry = tableLines[id] ?? "";
    expect(entry).toMatch(/^\d{10} 00000 n $/u);
    const offset = Number(entry.slice(0, 10));
    expect(text.slice(offset, offset + `${id} 0 obj\n`.length)).toBe(
      `${id} 0 obj\n`,
    );
  }

  // Verify every stream `/Length` matches its exact byte length.
  const streamMatches = [
    ...text.matchAll(/<< \/Length (\d+) >>\nstream\n([\s\S]*?)endstream/gu),
  ];
  expect(streamMatches).toHaveLength(expectedPages);
  for (const match of streamMatches) {
    const declared = Number(match[1]);
    const body = match[2] ?? "";
    expect(Buffer.byteLength(body, "ascii")).toBe(declared);
  }
}

describe("PdfDocument", () => {
  test("emits valid xref offsets, exact stream lengths, and strict 7-bit ASCII", () => {
    const doc = new PdfDocument();
    const ink = hexRgb("#112233");
    const tint = hexRgb("#eef2f5");
    const page1 = doc.addPage();
    page1.fillRect(40, 40, 200, 40, tint);
    page1.strokeRect(40, 40, 200, 40, ink, 1);
    page1.roundedRect(40, 100, 200, 40, 6, { fill: tint, stroke: ink });
    page1.circle(300, 120, 20, { stroke: ink });
    page1.line(40, 160, 240, 160, ink, 0.75, [4, 3]);
    page1.polyline(
      [
        [40, 180],
        [80, 180],
        [60, 210],
      ],
      { fill: ink, close: true },
    );
    page1.curvePath([40, 230], [[60, 210, 90, 250, 120, 230]], ink, 1);
    page1.text(
      "Rosa Mar\u00eda Reyes (Test)",
      40,
      260,
      "helvetica-bold",
      12,
      ink,
    );
    page1.textRight("Right", 500, 260, "times", 10, ink);
    page1.textCenter("Center", 306, 280, "courier", 10, ink);
    const after = page1.paragraph(
      "Wrapped paragraph text across lines.",
      40,
      300,
      90,
      "helvetica",
      10,
      14,
      ink,
    );
    expect(after).toBeGreaterThan(314);

    const page2 = doc.addPage();
    page2.text("Page Two", 40, 60, "helvetica", 12, ink);

    const rendered = doc.encode({
      title: "Unit Test PDF",
      author: "Continuity",
      subject: "Structural check",
      issuedAt: "2026-10-01T08:00:00Z",
    });
    expect(rendered.pageCount).toBe(2);
    assertValidPdfStructure(rendered.bytes, 2);
  });

  test("rejects non-ASCII characters in /Info strings", () => {
    const doc = new PdfDocument();
    doc.addPage().text("Hello", 40, 60, "helvetica", 12, hexRgb("#000000"));
    expect(() =>
      doc.encode({
        title: "Reyes\u2013Okafor",
        author: "Continuity",
        subject: "Info test",
        issuedAt: "2026-10-01T08:00:00Z",
      }),
    ).toThrow("PDF /Info string must be printable ASCII");
  });
});

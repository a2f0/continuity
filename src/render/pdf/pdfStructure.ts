import { expect } from "bun:test";

/**
 * Verify low-level PDF 1.4 structural invariants: strict 7-bit ASCII (no NUL
 * bytes), exact xref byte offsets for every object, and exact stream lengths.
 */
export function assertValidPdfStructure(
  bytes: Uint8Array,
  expectedPages: number,
): void {
  for (const byte of bytes) {
    expect(byte).toBeGreaterThan(0);
    expect(byte).toBeLessThan(0x80);
  }
  const text = new TextDecoder("ascii").decode(bytes);
  expect(text.startsWith("%PDF-1.4\n")).toBe(true);
  expect(text.endsWith("%%EOF\n")).toBe(true);
  expect(text).toContain(`/Count ${expectedPages}`);

  const startxrefMatch = /startxref\n(\d+)\n%%EOF\n$/u.exec(text);
  expect(startxrefMatch).not.toBeNull();
  const xrefOffset = Number(startxrefMatch?.[1]);
  expect(text.slice(xrefOffset, xrefOffset + 5)).toBe("xref\n");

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

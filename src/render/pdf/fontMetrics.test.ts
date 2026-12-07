import { describe, expect, test } from "bun:test";
import {
  encodeAsciiPdfString,
  encodePdfString,
  FONT_REF,
  measureText,
  PDF_FONT_DEFS,
  wrapText,
} from "./fontMetrics";

describe("fontMetrics", () => {
  test("maps every font definition to its ref", () => {
    for (const def of PDF_FONT_DEFS) {
      expect(FONT_REF[def.key]).toBe(def.ref);
    }
  });

  test("measures per-font AFM widths including WinAnsi glyphs and fixed Courier", () => {
    expect(measureText("ABCD", "courier", 10)).toBe(24);
    expect(measureText("\u2013", "helvetica", 10)).toBeCloseTo(5.56, 4);
    expect(measureText("\u2013", "times", 10)).toBeCloseTo(5.0, 4);
    expect(measureText("\u00f1", "helvetica-bold", 10)).toBeCloseTo(6.11, 4);
    expect(measureText("\u00f1", "helvetica", 10)).toBeCloseTo(5.56, 4);
  });

  test("wraps long text cleanly and preserves blank paragraph lines", () => {
    const lines = wrapText(
      "Alpha Beta Gamma Delta\n\nEpsilon Zeta",
      "courier",
      10,
      70,
    );
    expect(lines).toEqual(["Alpha Beta", "Gamma Delta", "", "Epsilon", "Zeta"]);
  });

  test("encodes WinAnsi escapes and rejects unsupported characters", () => {
    expect(encodePdfString("A (B) \\ C")).toBe("(A \\(B\\) \\\\ C)");
    expect(encodePdfString("Mar\u00eda \u2014 \u2022")).toBe(
      "(Mar\\355a \\227 \\225)",
    );
    expect(() => encodePdfString("Hello \u2603")).toThrow(
      "Unsupported PDF WinAnsi character",
    );
  });

  test("restricts /Info strings to printable ASCII", () => {
    expect(encodeAsciiPdfString("File (1)\\2")).toBe("(File \\(1\\)\\\\2)");
    expect(() => encodeAsciiPdfString("Mar\u00eda")).toThrow(
      "PDF /Info string must be printable ASCII",
    );
  });
});

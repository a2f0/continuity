import { describe, expect, test } from "bun:test";
import { world } from "../../../canon/world";
import { renderSeededPdf } from "./renderPdf";

describe("renderSeededPdf", () => {
  test("renders deterministic valid multi-page PDF 1.4 documents for every canon PDF", () => {
    expect(world.device.pdfs).toHaveLength(3);
    for (const spec of world.device.pdfs) {
      const first = renderSeededPdf(world, spec);
      const second = renderSeededPdf(world, spec);
      expect(first.bytes).toEqual(second.bytes);
      expect(first.pageCount).toBe(2);
      const text = new TextDecoder("ascii").decode(first.bytes);
      expect(text.startsWith("%PDF-1.4\n")).toBe(true);
      expect(text.endsWith("%%EOF\n")).toBe(true);
      expect(text).toContain("/Count 2");
      expect(text).toContain("/Encoding /WinAnsiEncoding");
      // Pure 7-bit ASCII (zero NUL bytes).
      expect(first.bytes.includes(0)).toBe(false);
    }
  });

  test("derives bank statement balances, employer payroll, and card digits from canon", () => {
    const bank = world.device.pdfs.find(
      (item) => item.kind === "bank_statement",
    );
    if (!bank) throw new Error("Missing bank statement fixture");
    const text = new TextDecoder("ascii").decode(
      renderSeededPdf(world, bank).bytes,
    );
    expect(text).toContain("(Alder Grove Bank)");
    expect(text).toContain("(Maya Elena Reyes)");
    expect(text).toContain("(Harborlight Studio - Payroll Direct Deposit)");
    expect(text).toContain("(Alder Grove Card Autopay \\(Ending 4242\\))");
    expect(text).toContain("($6,842.15)");
    expect(text).toContain("($10,514.36)");
  });

  test("derives mortgage borrowers (with WinAnsi accent), payment total, and canon policy", () => {
    const mortgage = world.device.pdfs.find(
      (item) => item.kind === "mortgage_statement",
    );
    if (!mortgage) throw new Error("Missing mortgage statement fixture");
    const text = new TextDecoder("ascii").decode(
      renderSeededPdf(world, mortgage).bytes,
    );
    // WinAnsi octal \355 for í in María.
    expect(text).toContain("Carlos Eduardo Reyes & Rosa Mar\\355a Reyes");
    expect(text).toContain("88 Juniper Lane");
    expect(text).toContain("Cedar Hollow Mutual");
    expect(text).toContain("CHM-HO-2291-0457");
    expect(text).toContain("($1,846.05)");
    expect(text).toContain("($16,614.45)");
  });

  test("derives legal filing spouses, legal witness names, and jurisdiction from canon", () => {
    const filing = world.device.pdfs.find(
      (item) => item.kind === "legal_filing",
    );
    if (!filing) throw new Error("Missing legal filing fixture");
    const text = new TextDecoder("ascii").decode(
      renderSeededPdf(world, filing).bytes,
    );
    expect(text).toContain("(STATE OF CASCADIA)");
    expect(text).toContain("(Maya Elena Reyes)");
    expect(text).toContain("(Daniel Chidi Okafor)");
    expect(text).toContain("(Samuel James Whitfield)");
    expect(text).toContain("(Teodoro Luis Reyes)");
    expect(text).toContain("(PA-2019-MR-04812)");
  });
});

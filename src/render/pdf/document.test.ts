import { describe, expect, test } from "bun:test";
import { renderBankStatement } from "./bankStatement";
import { hexRgb, PdfDocument } from "./document";
import { drawHandwrittenSignature } from "./emblems";
import { assertValidPdfStructure } from "./pdfStructure";

function renderSignatureBytes(label: string, underline = false): Uint8Array {
  const doc = new PdfDocument();
  const page = doc.addPage();
  drawHandwrittenSignature(
    page,
    40,
    40,
    180,
    30,
    label,
    hexRgb("#112233"),
    underline,
  );
  return doc.encode({
    title: "Signature Test",
    author: "Continuity",
    subject: "Signature",
    issuedAt: "2026-10-01T08:00:00Z",
  }).bytes;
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

  test("draws deterministic, distinct procedural signatures and ignores blank labels", () => {
    const mayaA = renderSignatureBytes("Maya Reyes");
    const mayaB = renderSignatureBytes("Maya Reyes");
    const daniel = renderSignatureBytes("Daniel Okafor");
    const clerk = renderSignatureBytes("Arthur Pendelton", true);
    const blank = renderSignatureBytes("   ");
    expect(mayaA).toEqual(mayaB);
    expect(mayaA).not.toEqual(daniel);
    expect(daniel).not.toEqual(clerk);
    expect(mayaA).not.toEqual(clerk);
    expect(new TextDecoder("ascii").decode(blank)).not.toContain(" c\n");
  });

  test("renders a bank statement with no cardLastFour and fewer than 10 rows", () => {
    const rendered = renderBankStatement({
      bankName: "Harbor Trust",
      holderName: "Jordan Sample",
      holderAddress: ["12 Main St", "Port Alder, CS 98471"],
      transactions: [
        {
          date: "2026-09-05",
          description: "Direct Deposit",
          category: "Payroll",
          amountCents: 120000,
        },
        {
          date: "2026-09-12",
          description: "Corner Market",
          category: "Groceries",
          amountCents: -4500,
        },
      ],
      spec: {
        kind: "bank_statement",
        id: "sample-bank",
        fileName: "Sample Bank Statement.pdf",
        holder: "maya-reyes",
        issuedAt: "2026-10-01T08:00:00-07:00",
        accountType: "Checking",
        accountNumber: "0000-1111",
        routingNumber: "000000111",
        statementNumber: "HT-202609",
        periodStart: "2026-09-01",
        periodEnd: "2026-09-30",
        branchAddress: "12 Harbor Way, Port Alder, CS 98471",
        depositInsurer: "Cascadia Deposit Insurance Corp.",
        phone: "(360) 555-0190",
        website: "harbortrust.example",
        openingBalanceCents: 50000,
        transactions: [],
      },
    });
    assertValidPdfStructure(rendered.bytes, 2);
    const text = new TextDecoder("ascii").decode(rendered.bytes);
    expect(text).toContain("enrolled in paperless monthly");
    expect(text).toContain("(Ending Balance)");
    expect(text).not.toContain("Continued on next page");
  });
});

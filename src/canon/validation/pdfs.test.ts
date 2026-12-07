import { describe, expect, test } from "bun:test";
import { world } from "../../../canon/world";
import type { SeededPdf } from "../pdfTypes";
import type { SharedFolder, World } from "../types";
import { validateWorld } from "../validate";

function withPdfs(pdfs: readonly SeededPdf[]): World {
  return {
    ...world,
    device: { ...world.device, pdfs },
  };
}

function withFolders(folders: readonly SharedFolder[]): World {
  return {
    ...world,
    device: {
      ...world.device,
      tearleads: { ...world.device.tearleads, folders },
    },
  };
}

describe("PDF canon validation", () => {
  test("accepts the canonical PDF documents", () => {
    expect(validateWorld(world)).toEqual([]);
  });

  test("rejects non-fictional phones, real domains, non-pdf names, and duplicate fileNames", () => {
    const [first, second] = world.device.pdfs;
    if (first?.kind !== "bank_statement" || !second) {
      throw new Error("Expected PDF fixtures");
    }
    const problems = validateWorld(
      withPdfs([
        {
          ...first,
          fileName: "statement.txt",
          phone: "(360) 555-1234",
          website: "aldergrovebank.com",
        },
        { ...second, fileName: "statement.txt" },
        ...world.device.pdfs.slice(2),
      ]),
    );
    expect(problems).toContain(
      'pdf fileName "statement.txt" is used more than once',
    );
    expect(problems).toContain(
      `pdf ${first.id}: fileName must be a non-empty .pdf name`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: phone (360) 555-1234 must use the 555-01XX range`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: website aldergrovebank.com must use a reserved RFC 2606 domain`,
    );
  });

  test("rejects out-of-order bank transactions, blank metadata, non-0000 routing, and row overflow", () => {
    const first = world.device.pdfs[0];
    if (first?.kind !== "bank_statement") {
      throw new Error("Expected bank statement fixture");
    }
    const overflow = Array.from({ length: 19 }, (_, index) => ({
      date: `2026-09-${String(index + 1).padStart(2, "0")}`,
      description: `Entry ${index + 1}`,
      category: "Other",
      amountCents: -100,
    }));
    const problems = validateWorld(
      withPdfs([
        {
          ...first,
          branchAddress: " ",
          routingNumber: "121000248",
          transactions: overflow,
        },
        ...world.device.pdfs.slice(1),
      ]),
    );
    expect(problems).toContain(
      `pdf ${first.id}: required bank statement text field is blank`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: routingNumber must start with 0000`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: bank statement needs 1 to 18 transactions`,
    );

    const reversed = validateWorld(
      withPdfs([
        { ...first, transactions: [...first.transactions].reverse() },
        ...world.device.pdfs.slice(1),
      ]),
    );
    expect(
      reversed.some((problem) => problem.includes("invalid transaction on")),
    ).toBe(true);
  });

  test("validates mortgage borrowers, policy, dates, escrow math, cents, and activity", () => {
    const mortgage = world.device.pdfs.find(
      (pdf) => pdf.kind === "mortgage_statement",
    );
    if (mortgage?.kind !== "mortgage_statement") {
      throw new Error("Expected mortgage statement fixture");
    }
    const problems = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) =>
          pdf.id === mortgage.id
            ? {
                ...mortgage,
                borrowers: ["carlos-reyes", "maya-reyes"],
                insuranceRecordId: "missing-policy",
                servicer: "",
                interestRatePercent: "4.125%",
                paymentDueDate: "2026-09-01",
                principalDueCents: -50,
                escrowDueCents: 100,
                activity: [
                  { date: "2026-09-29", description: "Future", amountCents: 0 },
                ],
              }
            : pdf,
        ),
      ),
    );
    expect(problems).toContain(
      `pdf ${mortgage.id}: borrowers must share the mortgaged property address`,
    );
    expect(problems).toContain(
      `pdf ${mortgage.id}: unknown insurance policy record missing-policy`,
    );
    expect(problems).toContain(
      `pdf ${mortgage.id}: required mortgage statement text field is blank`,
    );
    expect(problems).toContain(
      `pdf ${mortgage.id}: invalid interestRatePercent`,
    );
    expect(problems).toContain(
      `pdf ${mortgage.id}: mortgage statement dates are out of range`,
    );
    expect(problems).toContain(
      `pdf ${mortgage.id}: mortgage cent amounts must be positive integers`,
    );
    expect(problems).toContain(
      `pdf ${mortgage.id}: annual insurance and tax must equal 12 monthly escrow payments`,
    );
    expect(problems).toContain(
      `pdf ${mortgage.id}: invalid activity entry on 2026-09-29`,
    );
  });

  test("validates legal filing spouses, witnesses, ceremony age, dates, and blank fields", () => {
    const filing = world.device.pdfs.find((pdf) => pdf.kind === "legal_filing");
    if (filing?.kind !== "legal_filing") {
      throw new Error("Expected legal filing fixture");
    }
    const problems = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) =>
          pdf.id === filing.id
            ? {
                ...filing,
                spouses: ["maya-reyes", "theo-reyes"],
                witnesses: ["maya-reyes", "sam-whitfield"],
                ceremonyDate: "2020-01-01",
                officiant: " ",
              }
            : pdf,
        ),
      ),
    );
    expect(problems).toContain(
      `pdf ${filing.id}: spouses must be distinct married characters`,
    );
    expect(problems).toContain(
      `pdf ${filing.id}: witnesses must be distinct non-party characters`,
    );
    expect(problems).toContain(
      `pdf ${filing.id}: filing dates are out of range`,
    );
    expect(problems).toContain(
      `pdf ${filing.id}: required legal filing text field is blank`,
    );

    const minorProblems = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) =>
          pdf.id === filing.id
            ? { ...filing, ceremonyDate: "2010-06-15" }
            : pdf,
        ),
      ),
    );
    expect(minorProblems).toContain(
      `pdf ${filing.id}: theo-reyes was under 18 on 2010-06-15`,
    );
  });

  test("rejects unknown, same-folder duplicate, and cross-folder duplicate PDF refs", () => {
    const [family, album] = world.device.tearleads.folders;
    if (!family || !album) throw new Error("Expected two folders");
    const problems = validateWorld(
      withFolders([
        {
          ...family,
          pdfs: [
            "juniper-lane-mortgage-2026-09",
            "juniper-lane-mortgage-2026-09",
            "nope",
          ],
        },
        { ...album, pdfs: ["juniper-lane-mortgage-2026-09"] },
      ]),
    );
    expect(problems).toContain("folder Family references unknown pdf nope");
    expect(problems).toContain(
      "folder Family lists pdf juniper-lane-mortgage-2026-09 more than once",
    );
    expect(problems).toContain(
      "pdf juniper-lane-mortgage-2026-09 is placed in more than one folder",
    );
  });
});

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

  test("rejects non-fictional phone numbers, real domains, and non-pdf names", () => {
    const first = world.device.pdfs[0];
    if (first?.kind !== "bank_statement") {
      throw new Error("Expected bank statement fixture");
    }
    const problems = validateWorld(
      withPdfs([
        {
          ...first,
          fileName: "statement.txt",
          phone: "(360) 555-1234",
          website: "aldergrovebank.com",
        },
        ...world.device.pdfs.slice(1),
      ]),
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

  test("rejects out-of-order bank transactions and non-0000 routing numbers", () => {
    const first = world.device.pdfs[0];
    if (first?.kind !== "bank_statement") {
      throw new Error("Expected bank statement fixture");
    }
    const problems = validateWorld(
      withPdfs([
        {
          ...first,
          routingNumber: "121000248",
          transactions: [...first.transactions].reverse(),
        },
        ...world.device.pdfs.slice(1),
      ]),
    );
    expect(problems).toContain(
      `pdf ${first.id}: routingNumber must start with 0000`,
    );
    expect(
      problems.some((problem) => problem.includes("invalid transaction on")),
    ).toBe(true);
  });

  test("rejects mortgage statements citing unknown insurance records", () => {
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
            ? { ...mortgage, insuranceRecordId: "missing-policy" }
            : pdf,
        ),
      ),
    );
    expect(problems).toContain(
      `pdf ${mortgage.id}: unknown insurance policy record missing-policy`,
    );
  });

  test("rejects legal filings whose spouses are not married or witnesses overlap", () => {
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
  });

  test("rejects unknown or duplicated folder PDF references", () => {
    const [family, album] = world.device.tearleads.folders;
    if (!family || !album) throw new Error("Expected two folders");
    const problems = validateWorld(
      withFolders([
        { ...family, pdfs: ["juniper-lane-mortgage-2026-09", "nope"] },
        { ...album, pdfs: ["juniper-lane-mortgage-2026-09"] },
      ]),
    );
    expect(problems).toContain("folder Family references unknown pdf nope");
    expect(problems).toContain(
      "pdf juniper-lane-mortgage-2026-09 is placed in more than one folder",
    );
  });
});

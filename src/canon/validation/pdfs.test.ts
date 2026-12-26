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

  test("rejects non-fictional phones, real domains, non-pdf names, bad issuedAt, and duplicate fileNames", () => {
    const [first, second, third] = world.device.pdfs;
    if (first?.kind !== "bank_statement" || !second || !third) {
      throw new Error("Expected PDF fixtures");
    }
    const problems = validateWorld(
      withPdfs([
        {
          ...first,
          fileName: "statement.txt",
          issuedAt: "not-a-timestamp",
          phone: "(360) 555-1234",
          website: "aldergrovebank.com",
        },
        {
          ...second,
          fileName: "statement.txt",
          issuedAt: "2099-01-01T00:00:00Z",
        },
        third,
      ]),
    );
    expect(problems).toContain(
      'pdf fileName "statement.txt" is used more than once',
    );
    expect(problems).toContain(
      `pdf ${first.id}: fileName must be a non-empty .pdf name`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: invalid issuedAt timestamp not-a-timestamp`,
    );
    expect(problems).toContain(
      `pdf ${second.id}: issuedAt 2099-01-01T00:00:00Z is after story date`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: phone (360) 555-1234 must use the 555-01XX range`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: website aldergrovebank.com must use a reserved RFC 2606 domain`,
    );
  });

  test("rejects bank holder, account, period, transaction count, category count, and ordering errors", () => {
    const first = world.device.pdfs[0];
    if (first?.kind !== "bank_statement") {
      throw new Error("Expected bank statement fixture");
    }
    const overflow = Array.from({ length: 19 }, (_, index) => ({
      date: `2026-09-${String(index + 1).padStart(2, "0")}`,
      description: `Entry ${index + 1}`,
      category: `Category ${index + 1}`,
      amountCents: -100,
    }));
    const problems = validateWorld(
      withPdfs([
        {
          ...first,
          holder: "missing-person",
          accountNumber: "9999-7419",
          branchAddress: " ",
          routingNumber: "121000248",
          periodStart: "2026-09-30",
          periodEnd: "2026-09-01",
          transactions: overflow,
        },
        ...world.device.pdfs.slice(1),
      ]),
    );
    expect(problems).toContain(
      `pdf ${first.id}: unknown account holder missing-person`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: required bank statement text field is blank`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: routingNumber must start with 0000`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: accountNumber must start with 0000`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: statement period is out of range`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: bank statement needs 10 to 18 transactions`,
    );
    expect(problems).toContain(
      `pdf ${first.id}: bank statement may have at most 10 debit categories`,
    );

    const noCardHolder = world.characters.find(
      (person) => !person.documents.creditCard,
    );
    if (!noCardHolder)
      throw new Error("Expected character without credit card");
    const underflowAndNoCard = validateWorld(
      withPdfs([
        {
          ...first,
          holder: noCardHolder.id,
          transactions: first.transactions.slice(0, 5),
        },
        ...world.device.pdfs.slice(1),
      ]),
    );
    expect(underflowAndNoCard).toContain(
      `pdf ${first.id}: holder ${noCardHolder.id} has no bank card issuer`,
    );
    expect(underflowAndNoCard).toContain(
      `pdf ${first.id}: bank statement needs 10 to 18 transactions`,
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

  test("validates mortgage borrowers, policy fields, dates, escrow math, cents, and activity", () => {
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
                  {
                    kind: "tax_escrow" as const,
                    date: "2026-09-29",
                    description: "Future",
                    amountCents: 0,
                  },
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

    const overflowAndBadBorrowers = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) =>
          pdf.id === mortgage.id
            ? {
                ...mortgage,
                borrowers: ["carlos-reyes", "carlos-reyes"],
                activity: Array.from({ length: 8 }, (_, index) => ({
                  kind: "autopay" as const,
                  date: `2026-09-0${index + 1}`,
                })),
              }
            : pdf,
        ),
      ),
    );
    expect(overflowAndBadBorrowers).toContain(
      `pdf ${mortgage.id}: invalid borrowers list`,
    );
    expect(overflowAndBadBorrowers).toContain(
      `pdf ${mortgage.id}: mortgage statement needs 1 to 7 activity entries`,
    );

    const incompletePolicy = validateWorld(
      withFolders(
        world.device.tearleads.folders.map((folder) => ({
          ...folder,
          records: (folder.records ?? []).map((record) =>
            record.id === mortgage.insuranceRecordId
              ? { ...record, additions: [] }
              : record,
          ),
        })),
      ),
    );
    expect(incompletePolicy).toContain(
      `pdf ${mortgage.id}: insurance policy record ${mortgage.insuranceRecordId} is missing insurer, policyNumber, or expirationDate`,
    );
  });

  test("validates legal filing jurisdiction, spouses, witnesses, ceremony age, dates, and blank fields", () => {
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
                jurisdiction: "unknown-state",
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
      `pdf ${filing.id}: unknown jurisdiction unknown-state`,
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

  test("validates vehicle registration jurisdiction, vehicle back-link, owners, address, and blank fields", () => {
    const reg = world.device.pdfs.find(
      (pdf) => pdf.kind === "vehicle_registration",
    );
    if (reg?.kind !== "vehicle_registration") {
      throw new Error("Missing vehicle registration PDF fixture");
    }
    const problems = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) =>
          pdf.id === reg.id
            ? {
                ...reg,
                jurisdiction: "unknown-state",
                vehicleId: "missing-vehicle",
                owners: ["maya-reyes", "rosa-reyes"],
                registrationNumber: " ",
              }
            : pdf,
        ),
      ),
    );
    expect(problems).toContain(
      `pdf ${reg.id}: unknown jurisdiction unknown-state`,
    );
    expect(problems).toContain(
      `pdf ${reg.id}: unknown vehicle missing-vehicle`,
    );
    expect(problems).toContain(`pdf ${reg.id}: owners must share an address`);
    expect(problems).toContain(
      `pdf ${reg.id}: required registration text field is blank`,
    );

    const dupOwners = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) =>
          pdf.id === reg.id
            ? { ...reg, owners: ["maya-reyes", "maya-reyes"] }
            : pdf,
        ),
      ),
    );
    expect(dupOwners).toContain(`pdf ${reg.id}: invalid owners list`);

    const orphan = validateWorld({
      ...world,
      device: {
        ...world.device,
        household: {
          ...world.device.household,
          vehicles: (world.device.household.vehicles ?? []).map(
            ({ registrationPdf: _pdf, ...item }) => item,
          ),
        },
      },
    });
    expect(orphan).toContain(
      `pdf ${reg.id}: vehicle ${reg.vehicleId} does not reference registrationPdf ${reg.id}`,
    );
  });

  test("validates vehicle title, insurance declarations, pharmacy prescription, and license certificate back-links", () => {
    const title = world.device.pdfs.find((pdf) => pdf.kind === "vehicle_title");
    const decl = world.device.pdfs.find(
      (pdf) => pdf.kind === "insurance_declarations",
    );
    const rx = world.device.pdfs.find(
      (pdf) => pdf.kind === "pharmacy_prescription",
    );
    const cert = world.device.pdfs.find(
      (pdf) => pdf.kind === "license_certificate",
    );
    if (
      title?.kind !== "vehicle_title" ||
      decl?.kind !== "insurance_declarations" ||
      rx?.kind !== "pharmacy_prescription" ||
      cert?.kind !== "license_certificate"
    ) {
      throw new Error("Missing attached PDF fixtures");
    }
    const problems = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) => {
          if (pdf.id === title.id) {
            return { ...title, vehicleId: "missing-vehicle", titleNumber: " " };
          }
          if (pdf.id === decl.id) {
            return { ...decl, recordId: "missing-policy", coverages: [] };
          }
          if (pdf.id === rx.id) {
            return { ...rx, recordId: "missing-med", patient: "nobody" };
          }
          if (pdf.id === cert.id) {
            return { ...cert, recordId: "missing-license", holder: "nobody" };
          }
          return pdf;
        }),
      ),
    );
    expect(problems).toEqual(
      expect.arrayContaining([
        `pdf ${title.id}: unknown vehicle missing-vehicle`,
        `pdf ${title.id}: required title text field is blank`,
        `pdf ${decl.id}: unknown insurance_policy record missing-policy`,
        `pdf ${decl.id}: coverages must have 1 to 8 entries with label and limit`,
        `pdf ${rx.id}: unknown medication record missing-med`,
        `pdf ${rx.id}: unknown patient nobody`,
        `pdf ${cert.id}: unknown license record missing-license`,
        `pdf ${cert.id}: unknown holder nobody`,
      ]),
    );

    const mismatchedPeople = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) => {
          if (pdf.id === rx.id) {
            return { ...rx, patient: "daniel-okafor" };
          }
          if (pdf.id === cert.id) {
            return { ...cert, holder: "daniel-okafor" };
          }
          return pdf;
        }),
      ),
    );
    expect(mismatchedPeople).toEqual(
      expect.arrayContaining([
        `pdf ${rx.id}: patient daniel-okafor (Daniel Chidi Okafor) does not match record patientName "Maya Elena Reyes"`,
        `pdf ${cert.id}: holder daniel-okafor (Daniel Chidi Okafor) does not match record holderName "Carlos Eduardo Reyes"`,
      ]),
    );

    const earlyTitle = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) =>
          pdf.id === title.id
            ? { ...title, issuedAt: "2020-01-01T10:00:00-08:00" }
            : pdf,
        ),
      ),
    );
    expect(earlyTitle).toContain(
      `pdf ${title.id}: title issuedAt 2020-01-01T10:00:00-08:00 precedes vehicle purchaseDate 2021-04-17`,
    );

    const missingFields = validateWorld({
      ...world,
      device: {
        ...world.device,
        records: (world.device.records ?? []).map((record) =>
          record.id === "cascadia-sound-health-insurance"
            ? {
                ...record,
                fields: {
                  ...record.fields,
                  policyNumber: "",
                },
              }
            : record,
        ),
      },
    });
    expect(missingFields).toEqual(
      expect.arrayContaining([
        "pdf cascadia-sound-health-benefits-2026: record cascadia-sound-health-insurance is missing required fields: policyNumber",
      ]),
    );

    const premiumMismatchAndBounds = validateWorld(
      withPdfs(
        world.device.pdfs.map((pdf) => {
          if (pdf.id === "juniper-lane-home-declarations-2026") {
            return {
              ...pdf,
              annualPremiumCents: 99999,
              coverages: Array.from({ length: 9 }, (_, index) => ({
                label: `Item ${index}`,
                limit: "$100",
              })),
            };
          }
          if (pdf.id === rx.id) {
            return {
              ...rx,
              counselingNotes: Array.from({ length: 6 }, (_, i) => `Note ${i}`),
            };
          }
          if (pdf.id === cert.id) {
            return { ...cert, issuedAt: "2023-01-01T10:00:00-08:00" };
          }
          return pdf;
        }),
      ),
    );
    expect(premiumMismatchAndBounds).toEqual(
      expect.arrayContaining([
        "pdf juniper-lane-home-declarations-2026: annualPremiumCents (99999) does not match mortgage juniper-lane-mortgage-2026-09 annualInsuranceCents (168000)",
        "pdf juniper-lane-home-declarations-2026: coverages must have 1 to 8 entries with label and limit",
        `pdf ${rx.id}: counselingNotes must have 1 to 5 non-empty lines`,
        `pdf ${cert.id}: issuedAt 2023-01-01T10:00:00-08:00 falls outside license validity 2024-06-30..2028-06-30`,
      ]),
    );
  });
});

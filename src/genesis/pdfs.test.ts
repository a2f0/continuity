import { describe, expect, test } from "bun:test";
import { world } from "../../canon/world";
import { assertValidPdfStructure } from "../render/pdf/pdfStructure";
import { renderAllPdfs, renderPdfFromWorld } from "./pdfs";

describe("renderAllPdfs", () => {
  test("renders deterministic, structurally valid PDFs for every canon PDF", () => {
    const first = renderAllPdfs(world);
    const second = renderAllPdfs(world);
    expect(first.size).toBe(10);
    for (const spec of world.device.pdfs) {
      const a = first.get(spec.id);
      const b = second.get(spec.id);
      if (!a || !b) throw new Error(`Missing rendered PDF ${spec.id}`);
      expect(a.bytes).toEqual(b.bytes);
      const expectedPages =
        spec.kind === "bank_statement" ||
        spec.kind === "mortgage_statement" ||
        spec.kind === "legal_filing"
          ? 2
          : 1;
      expect(a.pageCount).toBe(expectedPages);
      assertValidPdfStructure(a.bytes, expectedPages);
    }
  });

  test("derives bank statement balances, employer payroll, and card digits from canon", () => {
    const bank = world.device.pdfs.find(
      (item) => item.kind === "bank_statement",
    );
    if (!bank) throw new Error("Missing bank statement fixture");
    const text = new TextDecoder("ascii").decode(
      renderPdfFromWorld(world, bank).bytes,
    );
    expect(text).toContain("(Alder Grove Bank)");
    expect(text).toContain("(Maya Elena Reyes)");
    expect(text).toContain("(Harborlight Studio - Payroll Direct Deposit)");
    expect(text).toContain("(Alder Grove Card Autopay \\(Ending 4242\\))");
    expect(text).toContain("($6,842.15)");
    expect(text).toContain("($10,514.36)");
  });

  test("derives mortgage borrowers, payment total, policy expiry, and scanline from canon", () => {
    const mortgage = world.device.pdfs.find(
      (item) => item.kind === "mortgage_statement",
    );
    if (!mortgage) throw new Error("Missing mortgage statement fixture");
    const text = new TextDecoder("ascii").decode(
      renderPdfFromWorld(world, mortgage).bytes,
    );
    expect(text).toContain("Carlos Eduardo Reyes & Rosa Mar\\355a Reyes");
    expect(text).toContain("88 Juniper Lane");
    expect(text).toContain("Cedar Hollow Mutual");
    expect(text).toContain("CHM-HO-2291-0457");
    expect(text).toContain("June 30, 2027");
    expect(text).toContain("July \\226 September 2026");
    expect(text).toContain("0000  008842  20261001  00184605");
    expect(text).toContain("($1,846.05)");
    expect(text).toContain("($16,614.45)");
  });

  test("derives legal filing spouses, witnesses, timestamp, and county seal from canon", () => {
    const filing = world.device.pdfs.find(
      (item) => item.kind === "legal_filing",
    );
    if (!filing) throw new Error("Missing legal filing fixture");
    const text = new TextDecoder("ascii").decode(
      renderPdfFromWorld(world, filing).bytes,
    );
    expect(text).toContain("(STATE OF CASCADIA)");
    expect(text).toContain("(PORT ALDER)");
    expect(text).toContain("(June 18, 2019 14:30)");
    expect(text).toContain("(Maya Elena Reyes)");
    expect(text).toContain("(Daniel Chidi Okafor)");
    expect(text).toContain("(Samuel James Whitfield)");
    expect(text).toContain("(Teodoro Luis Reyes)");
    expect(text).toContain("(PA-2019-MR-04812)");
  });

  test("derives vehicle registration details from canon vehicle and owners", () => {
    const reg = world.device.pdfs.find(
      (item) => item.kind === "vehicle_registration",
    );
    if (!reg) throw new Error("Missing vehicle registration fixture");
    const text = new TextDecoder("ascii").decode(
      renderPdfFromWorld(world, reg).bytes,
    );
    expect(text).toContain("(CS-742-KLP)");
    expect(text).toContain("(1VR21RDG8MA048392)");
    expect(text).toContain("(Maya Elena Reyes & Daniel Chidi Okafor)");
    expect(text).toContain("(Vespera)");
    expect(text).toContain("(Ridgeway)");
  });

  test("derives vehicle title, insurance declarations, pharmacy Rx, and license certificate PDFs from canon", () => {
    const title = world.device.pdfs.find(
      (item) => item.kind === "vehicle_title",
    );
    const decl = world.device.pdfs.find(
      (item) => item.id === "juniper-lane-home-declarations-2026",
    );
    const rx = world.device.pdfs.find(
      (item) => item.id === "maya-cetirizine-rx-2026",
    );
    const cert = world.device.pdfs.find(
      (item) => item.kind === "license_certificate",
    );
    if (!title || !decl || !rx || !cert) {
      throw new Error("Missing attached PDF fixtures");
    }
    const decode = (spec: (typeof world.device.pdfs)[number]) =>
      new TextDecoder("ascii").decode(renderPdfFromWorld(world, spec).bytes);
    expect(decode(title)).toContain("(CS-TTL-2021-409182)");
    expect(decode(title)).toContain("(1VR21RDG8MA048392)");
    expect(decode(decl)).toContain("(CHM-HO-2291-0457)");
    expect(decode(decl)).toContain("($1,680.00)");
    expect(decode(rx)).toContain("(Cetirizine 10 mg Tablet)");
    expect(decode(rx)).toContain("(JP-2026-44108)");
    expect(decode(cert)).toContain("(CS-BOAT-2406-8815)");
    expect(decode(cert)).toContain("(Carlos Eduardo Reyes)");
  });

  test("throws when a mortgage statement references a missing or incomplete insurance record", () => {
    const mortgage = world.device.pdfs.find(
      (item) => item.kind === "mortgage_statement",
    );
    if (mortgage?.kind !== "mortgage_statement") {
      throw new Error("Missing mortgage fixture");
    }
    expect(() =>
      renderPdfFromWorld(world, {
        ...mortgage,
        insuranceRecordId: "missing-policy",
      }),
    ).toThrow("Unknown insurance policy record: missing-policy");

    const stripped = {
      ...world,
      device: {
        ...world.device,
        tearleads: {
          ...world.device.tearleads,
          folders: world.device.tearleads.folders.map((folder) => ({
            ...folder,
            records: (folder.records ?? []).map((record) =>
              record.id === mortgage.insuranceRecordId
                ? { ...record, additions: [] }
                : record,
            ),
          })),
        },
      },
    };
    expect(() => renderPdfFromWorld(stripped, mortgage)).toThrow(
      "is missing insurer, policyNumber, or expirationDate",
    );
  });
});

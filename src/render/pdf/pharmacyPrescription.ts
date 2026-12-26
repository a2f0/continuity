import type { PharmacyPrescriptionPdf } from "../../canon/pdfTypes";
import {
  hexRgb,
  PAGE_WIDTH,
  PdfDocument,
  type PdfPage,
  type RenderedPdf,
} from "./document";
import { formatLongDate } from "./format";

export interface PharmacyPrescriptionInput {
  readonly medicationName: string;
  readonly strength: string;
  readonly dosageForm: string;
  readonly directions: string;
  readonly patientName: string;
  readonly patientBirthDate: string;
  readonly patientAddress: readonly string[];
  readonly prescriber: string;
  readonly pharmacy: string;
  readonly prescriptionNumber: string;
  readonly startDate: string;
  readonly endDate?: string;
  readonly spec: PharmacyPrescriptionPdf;
}

const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const INK = hexRgb("#1c2421");
const MUTED = hexRgb("#53625c");
const TEAL = hexRgb("#1d4b46");
const ACCENT = hexRgb("#448078");
const BORDER = hexRgb("#c8d3cf");
const SURFACE = hexRgb("#f4f8f7");
const TINT = hexRgb("#e3f0ed");
const WHITE = hexRgb("#ffffff");

function drawHeader(page: PdfPage, input: PharmacyPrescriptionInput): void {
  const { pharmacy, prescriptionNumber, spec } = input;
  page.fillRect(0, 0, PAGE_WIDTH, 110, TEAL);
  page.fillRect(0, 106, PAGE_WIDTH, 4, ACCENT);
  page.text(pharmacy.toUpperCase(), MARGIN, 44, "helvetica-bold", 18, WHITE);
  page.text(
    "PRESCRIPTION MEDICATION INFORMATION SHEET",
    MARGIN,
    68,
    "helvetica",
    10.5,
    TINT,
  );
  page.text(spec.pharmacyAddress, MARGIN, 88, "helvetica", 9, TINT);
  page.textRight(
    `RX # ${prescriptionNumber}`,
    PAGE_WIDTH - MARGIN,
    52,
    "courier-bold",
    11,
    WHITE,
  );
  page.textRight(
    `DISPENSED ${spec.issuedAt.slice(0, 10)}`,
    PAGE_WIDTH - MARGIN,
    74,
    "courier",
    9.5,
    TINT,
  );
}

function drawMedicationBanner(
  page: PdfPage,
  input: PharmacyPrescriptionInput,
): number {
  const y = 136;
  page.roundedRect(MARGIN, y, CONTENT_WIDTH, 76, 6, {
    fill: SURFACE,
    stroke: BORDER,
    lineWidth: 0.85,
  });
  page.text(
    "PRESCRIBED MEDICATION",
    MARGIN + 16,
    y + 20,
    "helvetica-bold",
    8,
    MUTED,
  );
  page.text(
    `${input.medicationName} ${input.strength} ${input.dosageForm}`,
    MARGIN + 16,
    y + 40,
    "helvetica-bold",
    15,
    TEAL,
  );
  page.text(
    `Directions: ${input.directions}`,
    MARGIN + 16,
    y + 60,
    "helvetica",
    10,
    INK,
  );
  return y + 102;
}

function drawDispensingTable(
  page: PdfPage,
  startY: number,
  input: PharmacyPrescriptionInput,
): number {
  const { spec } = input;
  let y = startY;
  page.text(
    "PATIENT & DISPENSING DETAILS",
    MARGIN,
    y,
    "helvetica-bold",
    10,
    TEAL,
  );
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, TEAL, 1.1);
  y += 22;

  const half = CONTENT_WIDTH / 2;
  const rows: readonly (readonly [string, string, string, string])[] = [
    [
      "Patient Name",
      input.patientName,
      "Date of Birth",
      formatLongDate(input.patientBirthDate),
    ],
    ["Prescriber", input.prescriber, "Rx Number", input.prescriptionNumber],
    [
      "Quantity Dispensed",
      spec.quantity,
      "Refills Remaining",
      spec.refillsRemaining,
    ],
    [
      "Start Date",
      formatLongDate(input.startDate),
      "Course / Review Date",
      input.endDate ? formatLongDate(input.endDate) : "Ongoing — annual review",
    ],
    ["NDC Reference", spec.ndc, "Pharmacist", spec.pharmacist],
  ];
  for (const [l1, v1, l2, v2] of rows) {
    page.text(l1.toUpperCase(), MARGIN, y, "helvetica-bold", 7.5, MUTED);
    page.text(
      v1,
      MARGIN,
      y + 14,
      l1 === "NDC Reference" ? "courier" : "helvetica",
      10,
      INK,
    );
    page.text(l2.toUpperCase(), MARGIN + half, y, "helvetica-bold", 7.5, MUTED);
    page.text(
      v2,
      MARGIN + half,
      y + 14,
      l2 === "Rx Number" ? "courier-bold" : "helvetica",
      10,
      INK,
    );
    page.line(MARGIN, y + 23, PAGE_WIDTH - MARGIN, y + 23, BORDER, 0.5);
    y += 32;
  }
  return y + 16;
}

function drawCounselingAndFooter(
  page: PdfPage,
  startY: number,
  input: PharmacyPrescriptionInput,
): void {
  const { spec } = input;
  let y = startY;
  page.text("PATIENT COUNSELING NOTES", MARGIN, y, "helvetica-bold", 10, TEAL);
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, TEAL, 1.1);
  y += 24;
  for (const note of spec.counselingNotes) {
    y =
      page.paragraph(
        `- ${note}`,
        MARGIN,
        y,
        CONTENT_WIDTH,
        "helvetica",
        9.5,
        14,
        INK,
      ) + 6;
  }
  y += 16;
  page.roundedRect(MARGIN, y, CONTENT_WIDTH, 54, 5, {
    fill: SURFACE,
    stroke: BORDER,
    lineWidth: 0.7,
  });
  page.text(
    "PATIENT ADDRESS ON FILE",
    MARGIN + 14,
    y + 18,
    "helvetica-bold",
    7.5,
    MUTED,
  );
  page.text(
    input.patientAddress.join(", "),
    MARGIN + 14,
    y + 36,
    "helvetica",
    9.5,
    INK,
  );
  page.line(MARGIN, 738, PAGE_WIDTH - MARGIN, 738, BORDER, 0.6);
  page.text(
    `${input.pharmacy} | ${spec.phone} | https://${spec.website}`,
    MARGIN,
    754,
    "courier",
    8,
    MUTED,
  );
  page.textRight(
    "Page 1 of 1",
    PAGE_WIDTH - MARGIN,
    754,
    "helvetica",
    8,
    MUTED,
  );
}

/** Deterministic 1-page Juniper Pharmacy Prescription Information PDF. */
export function renderPharmacyPrescription(
  input: PharmacyPrescriptionInput,
): RenderedPdf {
  const doc = new PdfDocument();
  const page = doc.addPage();
  drawHeader(page, input);
  const afterBanner = drawMedicationBanner(page, input);
  const afterTable = drawDispensingTable(page, afterBanner, input);
  drawCounselingAndFooter(page, afterTable, input);
  return doc.encode({
    title: input.spec.fileName.replace(/\.pdf$/u, ""),
    author: input.pharmacy,
    subject: `Prescription Sheet - ${input.medicationName} ${input.strength} (${input.prescriptionNumber})`,
    issuedAt: input.spec.issuedAt,
  });
}

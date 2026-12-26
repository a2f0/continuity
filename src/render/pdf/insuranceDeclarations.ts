import type { InsuranceDeclarationsPdf } from "../../canon/pdfTypes";
import {
  hexRgb,
  PAGE_WIDTH,
  PdfDocument,
  type PdfPage,
  type RenderedPdf,
} from "./document";
import { drawCascadiaLendingEmblem } from "./emblems";
import { formatCents, formatLongDate } from "./format";

export interface InsuranceDeclarationsInput {
  readonly insurer: string;
  readonly policyType: string;
  readonly planName: string;
  readonly policyNumber: string;
  readonly policyholder: string;
  readonly insured: string;
  readonly effectiveDate: string;
  readonly expirationDate: string;
  readonly agentName: string;
  readonly agentPhone: string;
  readonly memberId?: string;
  readonly groupNumber?: string;
  readonly rxBin?: string;
  readonly rxPcn?: string;
  readonly rxGroup?: string;
  readonly mortgagee?: string;
  readonly spec: InsuranceDeclarationsPdf;
}

const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const INK = hexRgb("#1c2422");
const MUTED = hexRgb("#54615d");
const TEAL = hexRgb("#1a4d54");
const ACCENT = hexRgb("#3b8088");
const BORDER = hexRgb("#c8d2d0");
const SURFACE = hexRgb("#f3f7f7");
const TINT = hexRgb("#e4f0f0");
const WHITE = hexRgb("#ffffff");

function drawHealthEmblem(
  page: PdfPage,
  x: number,
  y: number,
  size: number,
): void {
  page.roundedRect(x, y, size, size, size * 0.2, { fill: ACCENT });
  const cx = x + size * 0.5;
  const cy = y + size * 0.5;
  const arm = size * 0.26;
  const thick = size * 0.16;
  page.fillRect(cx - thick / 2, cy - arm, thick, arm * 2, WHITE);
  page.fillRect(cx - arm, cy - thick / 2, arm * 2, thick, WHITE);
}

function drawHeader(page: PdfPage, input: InsuranceDeclarationsInput): void {
  const { insurer, planName, policyNumber, policyType, spec } = input;
  page.fillRect(0, 0, PAGE_WIDTH, 114, TEAL);
  page.fillRect(0, 110, PAGE_WIDTH, 4, ACCENT);
  if (policyType === "health") {
    drawHealthEmblem(page, MARGIN, 34, 42);
  } else {
    drawCascadiaLendingEmblem(page, MARGIN, 34, 42, ACCENT, TINT, WHITE);
  }
  page.text(
    insurer.toUpperCase(),
    MARGIN + 56,
    48,
    "helvetica-bold",
    16,
    WHITE,
  );
  page.text(spec.documentHeading, MARGIN + 56, 70, "helvetica", 11, TINT);
  page.text(planName, MARGIN + 56, 88, "helvetica-bold", 10, WHITE);
  page.textRight(
    `POLICY # ${policyNumber}`,
    PAGE_WIDTH - MARGIN,
    56,
    "courier-bold",
    10.5,
    WHITE,
  );
  page.textRight(
    `ISSUED ${spec.issuedAt.slice(0, 10)}`,
    PAGE_WIDTH - MARGIN,
    78,
    "courier",
    9.5,
    TINT,
  );
}

function drawPolicySummary(
  page: PdfPage,
  startY: number,
  input: InsuranceDeclarationsInput,
): number {
  let y = startY;
  page.text("POLICY OVERVIEW", MARGIN, y, "helvetica-bold", 10, TEAL);
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, TEAL, 1.1);
  y += 22;

  const rows: [string, string, string, string][] = [
    ["Policyholder", input.policyholder, "Policy Number", input.policyNumber],
    ["Covered / Insured", input.insured, "Plan", input.planName],
    [
      "Effective Date",
      formatLongDate(input.effectiveDate),
      "Expiration Date",
      formatLongDate(input.expirationDate),
    ],
    [
      "Annual Premium",
      formatCents(input.spec.annualPremiumCents),
      "Deductible",
      formatCents(input.spec.deductibleCents),
    ],
  ];
  if (input.memberId || input.groupNumber) {
    rows.push([
      "Member ID",
      input.memberId ?? "-",
      "Group Number",
      input.groupNumber ?? "-",
    ]);
  }
  if (input.rxBin || input.rxPcn || input.rxGroup) {
    rows.push([
      "Pharmacy Rx BIN / PCN",
      `${input.rxBin ?? "-"} / ${input.rxPcn ?? "-"}`,
      "Rx Group",
      input.rxGroup ?? "-",
    ]);
  }

  const half = CONTENT_WIDTH / 2;
  for (const [l1, v1, l2, v2] of rows) {
    page.text(l1.toUpperCase(), MARGIN, y, "helvetica-bold", 7.5, MUTED);
    page.text(v1, MARGIN, y + 14, "helvetica", 10, INK);
    page.text(l2.toUpperCase(), MARGIN + half, y, "helvetica-bold", 7.5, MUTED);
    page.text(v2, MARGIN + half, y + 14, "helvetica", 10, INK);
    page.line(MARGIN, y + 22, PAGE_WIDTH - MARGIN, y + 22, BORDER, 0.5);
    y += 30;
  }
  return y + 12;
}

function drawCoverages(
  page: PdfPage,
  startY: number,
  input: InsuranceDeclarationsInput,
): number {
  let y = startY;
  page.text(
    "SCHEDULE OF COVERAGES & LIMITS",
    MARGIN,
    y,
    "helvetica-bold",
    10,
    TEAL,
  );
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, TEAL, 1.1);
  y += 20;

  page.fillRect(MARGIN, y, CONTENT_WIDTH, 22, SURFACE);
  page.text("COVERAGE", MARGIN + 10, y + 15, "helvetica-bold", 8.5, MUTED);
  page.textRight(
    "LIMIT / BENEFIT",
    PAGE_WIDTH - MARGIN - 10,
    y + 15,
    "helvetica-bold",
    8.5,
    MUTED,
  );
  y += 24;

  for (const item of input.spec.coverages) {
    page.text(item.label, MARGIN + 10, y + 14, "helvetica", 9.5, INK);
    page.textRight(
      item.limit,
      PAGE_WIDTH - MARGIN - 10,
      y + 14,
      "courier-bold",
      9.5,
      INK,
    );
    page.line(MARGIN, y + 21, PAGE_WIDTH - MARGIN, y + 21, BORDER, 0.45);
    y += 24;
  }
  return y + 16;
}

function drawFooter(
  page: PdfPage,
  startY: number,
  input: InsuranceDeclarationsInput,
): void {
  const { spec } = input;
  let y = startY;
  const mortgagee = input.mortgagee ?? spec.mortgagee;
  if (mortgagee) {
    page.roundedRect(MARGIN, y, CONTENT_WIDTH, 54, 5, {
      fill: SURFACE,
      stroke: BORDER,
      lineWidth: 0.7,
    });
    page.text(
      "MORTGAGEE CLAUSE",
      MARGIN + 12,
      y + 16,
      "helvetica-bold",
      7.5,
      MUTED,
    );
    page.paragraph(
      mortgagee,
      MARGIN + 12,
      y + 30,
      CONTENT_WIDTH - 24,
      "helvetica",
      9,
      12.5,
      INK,
    );
    y += 68;
  }
  page.text(
    `Agent: ${input.agentName} | ${input.agentPhone}`,
    MARGIN,
    y,
    "helvetica-bold",
    9.5,
    INK,
  );
  page.text(
    `${spec.insurerAddress} | Web: https://${spec.website}`,
    MARGIN,
    y + 15,
    "helvetica",
    8.5,
    MUTED,
  );
  page.line(MARGIN, 738, PAGE_WIDTH - MARGIN, 738, BORDER, 0.6);
  page.text(
    `${input.insurer} | ${input.policyNumber} | ${spec.phone}`,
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

/** Deterministic 1-page Insurance Declarations / Summary of Benefits PDF. */
export function renderInsuranceDeclarations(
  input: InsuranceDeclarationsInput,
): RenderedPdf {
  const doc = new PdfDocument();
  const page = doc.addPage();
  drawHeader(page, input);
  const afterSummary = drawPolicySummary(page, 140, input);
  const afterCoverages = drawCoverages(page, afterSummary, input);
  drawFooter(page, afterCoverages, input);
  return doc.encode({
    title: input.spec.fileName.replace(/\.pdf$/u, ""),
    author: input.insurer,
    subject: `${input.spec.documentHeading} - ${input.policyNumber}`,
    issuedAt: input.spec.issuedAt,
  });
}

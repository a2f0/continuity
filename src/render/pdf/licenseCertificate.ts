import type { LicenseCertificatePdf } from "../../canon/pdfTypes";
import {
  hexRgb,
  PAGE_WIDTH,
  PdfDocument,
  type PdfPage,
  type RenderedPdf,
} from "./document";
import { drawCountyClerkSeal, drawHandwrittenSignature } from "./emblems";
import { formatLongDate } from "./format";

export interface LicenseCertificateInput {
  readonly stateName: string;
  readonly holderName: string;
  readonly holderAddress: readonly string[];
  readonly issuer: string;
  readonly licenseType: string;
  readonly licenseNumber: string;
  readonly issueDate: string;
  readonly expirationDate: string;
  readonly privileges?: string;
  readonly customerId?: string;
  readonly spec: LicenseCertificatePdf;
}

const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const INK = hexRgb("#1b2528");
const MUTED = hexRgb("#526166");
const MARINE = hexRgb("#1a3c54");
const GOLD = hexRgb("#a98034");
const BORDER = hexRgb("#c4cfd6");
const SURFACE = hexRgb("#f3f7fa");
const TINT = hexRgb("#e4eef4");
const WHITE = hexRgb("#ffffff");

function drawHeader(page: PdfPage, input: LicenseCertificateInput): void {
  const { stateName, issuer, licenseNumber, spec } = input;
  page.fillRect(0, 0, PAGE_WIDTH, 118, MARINE);
  page.fillRect(0, 114, PAGE_WIDTH, 4, GOLD);
  page.text(
    `STATE OF ${stateName.toUpperCase()}`,
    MARGIN,
    40,
    "times-bold",
    10.5,
    TINT,
  );
  page.textRight(
    `NO. ${licenseNumber}`,
    PAGE_WIDTH - MARGIN,
    40,
    "courier-bold",
    10,
    WHITE,
  );
  page.text(spec.certificateHeading, MARGIN, 68, "times-bold", 16, WHITE);
  page.text(issuer, MARGIN, 92, "helvetica", 10.5, TINT);
  page.textRight(
    `EXPIRES ${input.expirationDate}`,
    PAGE_WIDTH - MARGIN,
    92,
    "courier",
    9.5,
    TINT,
  );
}

function drawCredentialRecord(
  page: PdfPage,
  input: LicenseCertificateInput,
): number {
  const { stateName, spec } = input;
  let y = 148;
  page.roundedRect(MARGIN, y, CONTENT_WIDTH, 76, 6, {
    fill: SURFACE,
    stroke: BORDER,
    lineWidth: 0.85,
  });
  page.text(
    "CERTIFIED HOLDER",
    MARGIN + 16,
    y + 20,
    "helvetica-bold",
    8,
    MUTED,
  );
  page.text(input.holderName, MARGIN + 16, y + 42, "times-bold", 17, MARINE);
  page.text(
    input.holderAddress.join(", "),
    MARGIN + 16,
    y + 60,
    "helvetica",
    9.5,
    INK,
  );

  y += 102;
  page.text("CREDENTIAL RECORD", MARGIN, y, "helvetica-bold", 10, MARINE);
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, MARINE, 1.1);
  y += 22;

  const half = CONTENT_WIDTH / 2;
  const rows: readonly (readonly [string, string, string, string])[] = [
    [
      "License / Certificate Number",
      input.licenseNumber,
      "Category",
      spec.categoryLabel,
    ],
    [
      "Issue Date",
      formatLongDate(input.issueDate),
      "Expiration Date",
      formatLongDate(input.expirationDate),
    ],
    [
      "Issuing Agency",
      input.issuer,
      input.customerId ? "Customer ID" : "Jurisdiction",
      input.customerId ?? stateName,
    ],
    [
      "Endorsements / Scope",
      input.privileges ?? spec.scopeSummary,
      "Status",
      "Active — Good Standing",
    ],
  ];
  for (const [l1, v1, l2, v2] of rows) {
    page.text(l1.toUpperCase(), MARGIN, y, "helvetica-bold", 7.5, MUTED);
    page.text(
      v1,
      MARGIN,
      y + 14,
      l1.includes("Number") ? "courier-bold" : "helvetica",
      10,
      INK,
    );
    page.text(l2.toUpperCase(), MARGIN + half, y, "helvetica-bold", 7.5, MUTED);
    page.text(v2, MARGIN + half, y + 14, "helvetica", 10, INK);
    page.line(MARGIN, y + 23, PAGE_WIDTH - MARGIN, y + 23, BORDER, 0.5);
    y += 33;
  }
  return y + 22;
}

function drawAttestationAndFooter(
  page: PdfPage,
  y: number,
  input: LicenseCertificateInput,
): void {
  const { stateName, spec } = input;
  page.paragraph(
    spec.attestation,
    MARGIN,
    y,
    CONTENT_WIDTH - 110,
    "helvetica",
    9,
    13.5,
    INK,
  );
  drawHandwrittenSignature(
    page,
    MARGIN,
    y + 56,
    160,
    24,
    spec.officialName,
    MARINE,
    true,
  );
  page.text(
    `${spec.officialName}, ${spec.officialTitle}`,
    MARGIN,
    y + 92,
    "helvetica",
    8.5,
    MUTED,
  );
  drawCountyClerkSeal(
    page,
    PAGE_WIDTH - MARGIN - 42,
    y + 44,
    36,
    spec.sealTop,
    stateName,
    MARINE,
    TINT,
    spec.sealSubTop,
    spec.sealSubBottom,
  );
  page.line(MARGIN, 738, PAGE_WIDTH - MARGIN, 738, BORDER, 0.6);
  page.text(
    `${spec.officeAddress} | ${spec.phone} | https://${spec.website}`,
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

/** Deterministic 1-page Cascadia Official License / Credential Certificate PDF. */
export function renderLicenseCertificate(
  input: LicenseCertificateInput,
): RenderedPdf {
  const doc = new PdfDocument();
  const page = doc.addPage();
  drawHeader(page, input);
  const afterRecord = drawCredentialRecord(page, input);
  drawAttestationAndFooter(page, afterRecord, input);
  return doc.encode({
    title: input.spec.fileName.replace(/\.pdf$/u, ""),
    author: input.issuer,
    subject: `${input.spec.certificateHeading} - ${input.licenseNumber}`,
    issuedAt: input.spec.issuedAt,
  });
}

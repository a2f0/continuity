import type { LegalFilingPdf } from "../../canon/pdfTypes";
import {
  hexRgb,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  PdfDocument,
  type PdfPage,
  type RenderedPdf,
} from "./document";
import { drawCountyClerkSeal, drawHandwrittenSignature } from "./emblems";
import { formatLongDate } from "./format";

export interface FilingParty {
  readonly legalName: string;
  readonly signatureLabel: string;
  readonly birthDate: string;
  readonly birthPlace: string;
  readonly addressLines: readonly string[];
}

export interface FilingWitness {
  readonly legalName: string;
  readonly addressLines: readonly string[];
}

export interface LegalFilingData {
  readonly stateName: string;
  readonly spouses: readonly [FilingParty, FilingParty];
  readonly witnesses: readonly [FilingWitness, FilingWitness];
  readonly spec: LegalFilingPdf;
}

const MARGIN = 52;
const CONTENT_W = PAGE_WIDTH - MARGIN * 2;

const PALETTE = {
  ink: hexRgb("#1E222B"),
  accent: hexRgb("#6B2B36"),
  muted: hexRgb("#565B66"),
  rule: hexRgb("#353C4A"),
  border: hexRgb("#C7C2B6"),
  parchment: hexRgb("#F7F5F0"),
  sealTint: hexRgb("#FBF8F3"),
  white: hexRgb("#FFFFFF"),
};

function drawDoubleRule(page: PdfPage, y: number): void {
  page.line(MARGIN, y, PAGE_WIDTH - MARGIN, y, PALETTE.rule, 1.4);
  page.line(MARGIN, y + 3.2, PAGE_WIDTH - MARGIN, y + 3.2, PALETTE.rule, 0.5);
}

function drawFooter(
  page: PdfPage,
  spec: LegalFilingPdf,
  pageNum: number,
  totalPages: number,
): void {
  const y = PAGE_HEIGHT - 36;
  page.line(MARGIN, y - 12, PAGE_WIDTH - MARGIN, y - 12, PALETTE.border, 0.6);
  page.text(
    `Instrument No. ${spec.instrumentNumber}  \u2022  ${spec.bookVolume}  \u2022  ${spec.county}`,
    MARGIN,
    y,
    "times",
    8,
    PALETTE.muted,
  );
  page.textRight(
    `Page ${pageNum} of ${totalPages}`,
    PAGE_WIDTH - MARGIN,
    y,
    "times-bold",
    8,
    PALETTE.muted,
  );
}

function drawRecordingStamp(page: PdfPage, spec: LegalFilingPdf): void {
  const boxW = 196;
  const boxX = PAGE_WIDTH - MARGIN - boxW;
  page.roundedRect(boxX, 42, boxW, 68, 3, {
    fill: PALETTE.parchment,
    stroke: PALETTE.accent,
    lineWidth: 1,
  });
  page.textCenter(
    "RECORDED OFFICIAL FILING",
    boxX + boxW / 2,
    55,
    "times-bold",
    7.8,
    PALETTE.accent,
  );
  page.line(boxX + 8, 60, boxX + boxW - 8, 60, PALETTE.border, 0.6);
  const filedDate = spec.issuedAt.slice(0, 10);
  const filedTime = spec.issuedAt.slice(11, 16);
  const stampRows: readonly [string, string][] = [
    ["Instrument No.:", spec.instrumentNumber],
    ["Record:", spec.bookVolume],
    ["Filed:", `${formatLongDate(filedDate)} ${filedTime}`],
    ["Docket:", spec.docketNumber],
  ];
  let sy = 71;
  for (const [label, value] of stampRows) {
    page.text(label, boxX + 9, sy, "times-bold", 7.6, PALETTE.muted);
    page.textRight(
      value,
      boxX + boxW - 9,
      sy,
      "courier-bold",
      7.6,
      PALETTE.ink,
    );
    sy += 11.5;
  }
}

function drawMastheadAndStamp(page: PdfPage, data: LegalFilingData): void {
  const { spec } = data;
  page.text(
    `STATE OF ${data.stateName.toUpperCase()}`,
    MARGIN,
    56,
    "times-bold",
    13,
    PALETTE.ink,
  );
  page.text(
    spec.county.toUpperCase(),
    MARGIN,
    72,
    "times-bold",
    10.5,
    PALETTE.accent,
  );
  page.text(spec.office, MARGIN, 86, "times-italic", 9.5, PALETTE.muted);
  page.text(spec.officeAddress, MARGIN, 99, "times", 8.5, PALETTE.muted);
  drawRecordingStamp(page, spec);

  drawDoubleRule(page, 122);
  page.textCenter(
    "CERTIFICATE AND RECORD OF MARRIAGE FILING",
    PAGE_WIDTH / 2,
    146,
    "times-bold",
    14,
    PALETTE.ink,
  );
  page.textCenter(
    "CERTIFIED PUBLIC RECORD \u2014 VITAL AND CIVIL REGISTRY",
    PAGE_WIDTH / 2,
    161,
    "times-italic",
    9.5,
    PALETTE.muted,
  );

  const [first, second] = data.spouses;
  page.roundedRect(MARGIN, 174, CONTENT_W, 44, 3, {
    fill: PALETTE.parchment,
    stroke: PALETTE.border,
    lineWidth: 0.75,
  });
  page.textCenter(
    "IN THE MATTER OF THE MARRIAGE RECORD OF",
    PAGE_WIDTH / 2,
    191,
    "times",
    8.5,
    PALETTE.muted,
  );
  page.textCenter(
    `${first.legalName.toUpperCase()}  AND  ${second.legalName.toUpperCase()}`,
    PAGE_WIDTH / 2,
    208,
    "times-bold",
    11,
    PALETTE.ink,
  );
}

function drawPartyColumn(
  page: PdfPage,
  x: number,
  y: number,
  w: number,
  heading: string,
  party: FilingParty,
): void {
  page.fillRect(x, y, w, 132, PALETTE.white);
  page.fillRect(x, y, w, 22, PALETTE.parchment);
  page.line(x, y + 22, x + w, y + 22, PALETTE.border, 0.6);
  page.strokeRect(x, y, w, 132, PALETTE.border, 0.75);
  page.text(heading, x + 10, y + 14.5, "times-bold", 8.5, PALETTE.accent);
  const rows: readonly [string, string][] = [
    ["Full Legal Name", party.legalName],
    ["Date of Birth", formatLongDate(party.birthDate)],
    ["Place of Birth", party.birthPlace],
    ["Residence", party.addressLines[0] ?? ""],
    ["City, State & ZIP", party.addressLines[1] ?? ""],
  ];
  let ry = y + 36;
  for (const [label, value] of rows) {
    page.text(`${label}:`, x + 10, ry, "times-bold", 8.2, PALETTE.muted);
    page.text(value, x + 92, ry, "times", 8.8, PALETTE.ink);
    ry += 19;
  }
}

function drawSectionHeading(page: PdfPage, y: number, title: string): void {
  page.text(title, MARGIN, y, "times-bold", 10.5, PALETTE.ink);
  page.line(MARGIN, y + 4, PAGE_WIDTH - MARGIN, y + 4, PALETTE.accent, 0.9);
}

function drawSolemnizationAndWitnesses(
  page: PdfPage,
  data: LegalFilingData,
): void {
  const { spec } = data;
  const [first, second] = data.spouses;
  drawSectionHeading(
    page,
    404,
    "SECTION II.  SOLEMNIZATION AND OFFICIANT RETURN",
  );
  const filedDate = spec.issuedAt.slice(0, 10);
  const details: readonly [string, string][] = [
    ["Date of Ceremony:", formatLongDate(spec.ceremonyDate)],
    ["Place of Solemnization:", spec.ceremonyLocation],
    ["Officiant:", spec.officiant],
    ["Date Recorded:", formatLongDate(filedDate)],
  ];
  let dy = 426;
  for (const [label, value] of details) {
    page.text(label, MARGIN + 6, dy, "times-bold", 9, PALETTE.muted);
    page.text(value, MARGIN + 132, dy, "times", 9.5, PALETTE.ink);
    dy += 17;
  }
  page.paragraph(
    `I hereby certify that on ${formatLongDate(spec.ceremonyDate)}, at ${spec.ceremonyLocation}, I joined in lawful marriage ${first.legalName} and ${second.legalName}, in accordance with the laws of the State of ${data.stateName}, in the presence of the attesting witnesses recorded below.`,
    MARGIN + 6,
    dy + 6,
    CONTENT_W - 12,
    "times-italic",
    9.4,
    13.5,
    PALETTE.ink,
  );

  drawSectionHeading(page, 574, "SECTION III.  ATTESTING WITNESSES");
  const colW = (CONTENT_W - 16) / 2;
  const labels = ["WITNESS ONE", "WITNESS TWO"] as const;
  for (const [index, witness] of data.witnesses.entries()) {
    const x = MARGIN + index * (colW + 16);
    page.roundedRect(x, 590, colW, 78, 3, {
      fill: PALETTE.parchment,
      stroke: PALETTE.border,
      lineWidth: 0.7,
    });
    page.text(
      labels[index] ?? "",
      x + 10,
      606,
      "times-bold",
      7.8,
      PALETTE.accent,
    );
    page.text(witness.legalName, x + 10, 623, "times-bold", 10, PALETTE.ink);
    page.text(
      witness.addressLines[0] ?? "",
      x + 10,
      639,
      "times",
      8.8,
      PALETTE.muted,
    );
    page.text(
      witness.addressLines[1] ?? "",
      x + 10,
      653,
      "times",
      8.8,
      PALETTE.muted,
    );
  }
}

function drawClerkSignatureBlock(
  page: PdfPage,
  spec: LegalFilingPdf,
  boxY: number,
): void {
  const rightX = MARGIN + 156;
  drawHandwrittenSignature(
    page,
    rightX + 4,
    boxY + 86,
    165,
    30,
    spec.clerkName.split(",")[0] ?? spec.clerkName,
    PALETTE.ink,
    true,
  );
  page.line(
    rightX,
    boxY + 120,
    PAGE_WIDTH - MARGIN - 20,
    boxY + 120,
    PALETTE.rule,
    0.8,
  );
  page.text(spec.clerkName, rightX, boxY + 135, "times-bold", 9.5, PALETTE.ink);
  page.text(
    `${spec.office}, ${spec.county}`,
    rightX,
    boxY + 148,
    "times-italic",
    8.5,
    PALETTE.muted,
  );
  page.text(
    `${spec.officeAddress}  \u2022  ${spec.phone}`,
    rightX,
    boxY + 162,
    "times",
    8,
    PALETTE.muted,
  );
  page.text(
    `Verification Registry: https://${spec.website}`,
    rightX,
    boxY + 175,
    "courier",
    7.8,
    PALETTE.muted,
  );
}

function drawClerkCertificate(
  page: PdfPage,
  data: LegalFilingData,
  certY: number,
): void {
  const { spec } = data;
  drawSectionHeading(
    page,
    certY,
    "SECTION VI.  CLERK'S CERTIFICATE OF RECORDING AND TRUE COPY",
  );
  const boxY = certY + 16;
  page.roundedRect(MARGIN, boxY, CONTENT_W, 194, 4, {
    fill: PALETTE.parchment,
    stroke: PALETTE.accent,
    lineWidth: 0.9,
  });
  const filedDate = spec.issuedAt.slice(0, 10);
  const countyLabel = spec.county.replace(/\s+County$/iu, "");
  page.paragraph(
    `I, ${spec.clerkName}, do hereby certify that the foregoing is a full, true, and correct copy of the original Certificate and Record of Marriage filed in this office on ${formatLongDate(filedDate)}, as Instrument Number ${spec.instrumentNumber}, recorded in ${spec.bookVolume} of the Official Vital Records of ${spec.county}, State of ${data.stateName}.`,
    MARGIN + 16,
    boxY + 24,
    CONTENT_W - 32,
    "times",
    9.4,
    14,
    PALETTE.ink,
  );
  drawCountyClerkSeal(
    page,
    MARGIN + 78,
    boxY + 132,
    40,
    countyLabel,
    data.stateName,
    PALETTE.accent,
    PALETTE.sealTint,
  );
  drawClerkSignatureBlock(page, spec, boxY);
}

function drawPageTwoBody(page: PdfPage, data: LegalFilingData): void {
  const { spec } = data;
  const [first, second] = data.spouses;
  drawSectionHeading(
    page,
    84,
    "SECTION IV.  STATUTORY NAME RETENTION AND LEGAL EFFECT",
  );
  let cursor = page.paragraph(
    `1. Election of Legal Names. Pursuant to ${spec.statuteReference}, both contracting parties affirmed on the marriage license application and return that each spouse elects to retain their full legal name following solemnization: ${first.legalName} (Party A) and ${second.legalName} (Party B).`,
    MARGIN + 6,
    108,
    CONTENT_W - 12,
    "times",
    9.8,
    14.5,
    PALETTE.ink,
  );
  cursor += 6;
  cursor = page.paragraph(
    `2. Evidentiary Force. This instrument has been examined, indexed in ${spec.bookVolume} under Docket ${spec.docketNumber}, and permanently recorded in the public vital records of ${spec.county}, State of ${data.stateName}. A certified copy bearing the seal of the County Clerk is prima facie evidence of the facts stated herein in all courts and administrative proceedings.`,
    MARGIN + 6,
    cursor,
    CONTENT_W - 12,
    "times",
    9.8,
    14.5,
    PALETTE.ink,
  );

  drawSectionHeading(
    page,
    cursor + 20,
    "SECTION V.  EXECUTION AND PARTY SIGNATURES",
  );
  const sigY = cursor + 40;
  const colW = (CONTENT_W - 24) / 2;
  const signers: readonly [FilingParty, string][] = [
    [first, "Party A Signature"],
    [second, "Party B Signature"],
  ];
  for (const [index, [party, caption]] of signers.entries()) {
    const x = MARGIN + index * (colW + 24);
    drawHandwrittenSignature(
      page,
      x + 8,
      sigY + 6,
      145,
      32,
      party.signatureLabel,
      PALETTE.ink,
    );
    page.line(x, sigY + 42, x + colW, sigY + 42, PALETTE.rule, 0.8);
    page.text(party.legalName, x, sigY + 56, "times-bold", 9.5, PALETTE.ink);
    page.text(
      `${caption}  \u2022  Signed ${formatLongDate(spec.ceremonyDate)}`,
      x,
      sigY + 69,
      "times-italic",
      8.2,
      PALETTE.muted,
    );
  }
  drawClerkCertificate(page, data, sigY + 104);
}

export function renderLegalFiling(data: LegalFilingData): RenderedPdf {
  const { spec } = data;
  const doc = new PdfDocument();

  const page1 = doc.addPage();
  drawMastheadAndStamp(page1, data);
  drawSectionHeading(page1, 240, "SECTION I.  PARTY PARTICULARS");
  const colW = (CONTENT_W - 16) / 2;
  drawPartyColumn(page1, MARGIN, 254, colW, "PARTY A", data.spouses[0]);
  drawPartyColumn(
    page1,
    MARGIN + colW + 16,
    254,
    colW,
    "PARTY B",
    data.spouses[1],
  );
  drawSolemnizationAndWitnesses(page1, data);
  drawFooter(page1, spec, 1, 2);

  const page2 = doc.addPage();
  page2.text(
    `STATE OF ${data.stateName.toUpperCase()}  \u2022  ${spec.county.toUpperCase()}`,
    MARGIN,
    42,
    "times-bold",
    9.5,
    PALETTE.ink,
  );
  page2.textRight(
    `INSTRUMENT NO. ${spec.instrumentNumber}`,
    PAGE_WIDTH - MARGIN,
    42,
    "courier-bold",
    8.5,
    PALETTE.accent,
  );
  drawDoubleRule(page2, 52);
  drawPageTwoBody(page2, data);
  drawFooter(page2, spec, 2, 2);

  return doc.encode({
    title: spec.fileName.replace(/\.pdf$/u, ""),
    author: `${spec.county} ${spec.office}`,
    subject: `Certified Marriage Record Filing (${spec.instrumentNumber})`,
    issuedAt: spec.issuedAt,
  });
}

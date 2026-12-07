import type { MortgageStatementPdf } from "../../canon/pdfTypes";
import {
  hexRgb,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  PdfDocument,
  type PdfPage,
  type RenderedPdf,
} from "./document";
import { drawCascadiaLendingEmblem } from "./emblems";
import { wrapText } from "./fontMetrics";
import {
  formatCents,
  formatLongDate,
  formatMonthRange,
  formatShortDate,
  formatSignedCents,
} from "./format";

export interface ResolvedMortgageActivity {
  readonly date: string;
  readonly description: string;
  readonly amountCents: number;
}

export interface MortgageStatementData {
  readonly borrowerNames: string;
  readonly propertyAddress: readonly string[];
  readonly insurerName: string;
  readonly policyNumber: string;
  readonly policyExpirationDate: string;
  readonly activity: readonly ResolvedMortgageActivity[];
  readonly spec: MortgageStatementPdf;
}

const MARGIN = 44;
const CONTENT_W = PAGE_WIDTH - MARGIN * 2;

const PALETTE = {
  primary: hexRgb("#163252"),
  accent: hexRgb("#2B6A7C"),
  tint: hexRgb("#F2F6FA"),
  rowAlt: hexRgb("#F8FAFC"),
  border: hexRgb("#C9D6E3"),
  ink: hexRgb("#19222C"),
  muted: hexRgb("#566473"),
  white: hexRgb("#FFFFFF"),
  credit: hexRgb("#1D6B4A"),
};

function monthlyPaymentCents(spec: MortgageStatementPdf): number {
  return spec.principalDueCents + spec.interestDueCents + spec.escrowDueCents;
}

function drawFooter(
  page: PdfPage,
  spec: MortgageStatementPdf,
  pageNum: number,
  totalPages: number,
): void {
  const y = PAGE_HEIGHT - 34;
  page.line(MARGIN, y - 12, PAGE_WIDTH - MARGIN, y - 12, PALETTE.border, 0.6);
  page.text(
    `${spec.servicer}  \u2022  Loan # ${spec.loanNumber}  \u2022  ${spec.phone}`,
    MARGIN,
    y,
    "helvetica",
    7.5,
    PALETTE.muted,
  );
  page.textRight(
    `Page ${pageNum} of ${totalPages}`,
    PAGE_WIDTH - MARGIN,
    y,
    "helvetica-bold",
    7.5,
    PALETTE.muted,
  );
}

function drawHeader(page: PdfPage, data: MortgageStatementData): void {
  page.fillRect(0, 0, PAGE_WIDTH, 76, PALETTE.primary);
  drawCascadiaLendingEmblem(
    page,
    MARGIN,
    18,
    38,
    PALETTE.accent,
    PALETTE.tint,
    PALETTE.white,
  );
  page.text(
    data.spec.servicer,
    MARGIN + 48,
    35,
    "helvetica-bold",
    15.5,
    PALETTE.white,
  );
  page.text(
    "PERIODIC MORTGAGE STATEMENT",
    MARGIN + 48,
    50,
    "helvetica",
    8.5,
    PALETTE.border,
  );
  const statementDate = data.spec.issuedAt.slice(0, 10);
  page.textRight(
    `Statement Date: ${formatShortDate(statementDate)}`,
    PAGE_WIDTH - MARGIN,
    32,
    "helvetica-bold",
    9,
    PALETTE.white,
  );
  page.textRight(
    `Loan Number: ${data.spec.loanNumber}`,
    PAGE_WIDTH - MARGIN,
    46,
    "courier",
    8.5,
    PALETTE.border,
  );
  page.textRight(
    `https://${data.spec.website}`,
    PAGE_WIDTH - MARGIN,
    59,
    "helvetica",
    7.8,
    PALETTE.border,
  );
}

function drawBorrowerAndDue(page: PdfPage, data: MortgageStatementData): void {
  const y = 96;
  page.text(
    "BORROWERS & PROPERTY",
    MARGIN,
    y,
    "helvetica-bold",
    7.5,
    PALETTE.accent,
  );
  page.text(
    data.borrowerNames,
    MARGIN,
    y + 15,
    "helvetica-bold",
    10.5,
    PALETTE.ink,
  );
  let py = y + 29;
  for (const line of data.propertyAddress) {
    page.text(line, MARGIN, py, "helvetica", 9, PALETTE.muted);
    py += 13;
  }
  page.text(
    `AutoPay Status: Enrolled (Drafted on the 1st of each month)`,
    MARGIN,
    py + 6,
    "helvetica-oblique",
    8,
    PALETTE.accent,
  );

  const boxW = 216;
  const boxX = PAGE_WIDTH - MARGIN - boxW;
  page.roundedRect(boxX, y - 6, boxW, 74, 6, {
    fill: PALETTE.tint,
    stroke: PALETTE.primary,
    lineWidth: 1,
  });
  page.text(
    "TOTAL AMOUNT DUE",
    boxX + 12,
    y + 10,
    "helvetica-bold",
    7.5,
    PALETTE.accent,
  );
  page.text(
    formatCents(monthlyPaymentCents(data.spec)),
    boxX + 12,
    y + 34,
    "helvetica-bold",
    19,
    PALETTE.primary,
  );
  page.text(
    `Payment Due Date: ${formatLongDate(data.spec.paymentDueDate)}`,
    boxX + 12,
    y + 50,
    "helvetica-bold",
    8,
    PALETTE.ink,
  );
  page.text(
    "Scheduled via AutoPay \u2014 Do not mail duplicate payment",
    boxX + 12,
    y + 61,
    "helvetica",
    7,
    PALETTE.muted,
  );
}

function drawKeyValuePanel(
  page: PdfPage,
  x: number,
  y: number,
  w: number,
  title: string,
  rows: readonly (readonly [string, string, boolean?])[],
): number {
  const h = 28 + rows.length * 18 + 8;
  page.fillRect(x, y, w, h, PALETTE.white);
  page.fillRect(x, y, w, 22, PALETTE.tint);
  page.line(x, y + 22, x + w, y + 22, PALETTE.border, 0.7);
  page.strokeRect(x, y, w, h, PALETTE.border, 0.75);
  page.text(title, x + 10, y + 14.5, "helvetica-bold", 8, PALETTE.primary);
  let ry = y + 36;
  for (const [label, value, bold] of rows) {
    if (bold) {
      page.line(x + 10, ry - 11, x + w - 10, ry - 11, PALETTE.border, 0.6);
    }
    page.text(
      label,
      x + 10,
      ry,
      bold ? "helvetica-bold" : "helvetica",
      8.2,
      bold ? PALETTE.primary : PALETTE.ink,
    );
    page.textRight(
      value,
      x + w - 10,
      ry,
      bold ? "helvetica-bold" : "helvetica-bold",
      8.4,
      bold ? PALETTE.primary : PALETTE.ink,
    );
    ry += 18;
  }
  return y + h;
}

function drawPastPaymentRow(
  page: PdfPage,
  row: readonly [string, number, number, boolean],
  index: number,
  rowY: number,
): number {
  const [label, last, ytd, total] = row;
  const h = total ? 22 : 20;
  if (total) {
    page.fillRect(MARGIN, rowY, CONTENT_W, h, PALETTE.tint);
  } else if (index % 2 === 1) {
    page.fillRect(MARGIN, rowY, CONTENT_W, h, PALETTE.rowAlt);
  }
  const font = total ? "helvetica-bold" : "helvetica";
  page.text(label, MARGIN + 10, rowY + 13.5, font, 8.3, PALETTE.ink);
  page.textRight(
    formatCents(last),
    MARGIN + 360,
    rowY + 13.5,
    font,
    8.3,
    PALETTE.ink,
  );
  page.textRight(
    formatCents(ytd),
    PAGE_WIDTH - MARGIN - 10,
    rowY + 13.5,
    font,
    8.3,
    PALETTE.ink,
  );
  page.line(
    MARGIN,
    rowY + h,
    PAGE_WIDTH - MARGIN,
    rowY + h,
    total ? PALETTE.primary : PALETTE.border,
    total ? 0.9 : 0.4,
  );
  return rowY + h;
}

function drawPastPayments(
  page: PdfPage,
  spec: MortgageStatementPdf,
  y: number,
): number {
  page.text(
    "Past Payments Breakdown",
    MARGIN,
    y,
    "helvetica-bold",
    10,
    PALETTE.primary,
  );
  const ty = y + 9;
  page.fillRect(MARGIN, ty, CONTENT_W, 20, PALETTE.primary);
  page.text(
    "COMPONENT",
    MARGIN + 10,
    ty + 13,
    "helvetica-bold",
    7.5,
    PALETTE.white,
  );
  page.textRight(
    "PAID LAST MONTH",
    MARGIN + 360,
    ty + 13,
    "helvetica-bold",
    7.5,
    PALETTE.white,
  );
  page.textRight(
    "PAID YEAR TO DATE",
    PAGE_WIDTH - MARGIN - 10,
    ty + 13,
    "helvetica-bold",
    7.5,
    PALETTE.white,
  );
  const ytdTotal =
    spec.ytdPrincipalCents + spec.ytdInterestCents + spec.ytdEscrowCents;
  const rows: readonly [string, number, number, boolean][] = [
    ["Principal", spec.principalDueCents, spec.ytdPrincipalCents, false],
    ["Interest", spec.interestDueCents, spec.ytdInterestCents, false],
    [
      "Escrow (Taxes & Insurance)",
      spec.escrowDueCents,
      spec.ytdEscrowCents,
      false,
    ],
    ["Fees and Charges", 0, 0, false],
    ["Total Paid", monthlyPaymentCents(spec), ytdTotal, true],
  ];
  let rowY = ty + 20;
  for (const [index, row] of rows.entries()) {
    rowY = drawPastPaymentRow(page, row, index, rowY);
  }
  return rowY;
}

function drawActivity(
  page: PdfPage,
  data: MortgageStatementData,
  y: number,
): void {
  const firstDate = data.activity[0]?.date;
  const lastDate = data.activity.at(-1)?.date;
  const rangeLabel =
    firstDate && lastDate ? ` (${formatMonthRange(firstDate, lastDate)})` : "";
  page.text(
    `Transaction Activity${rangeLabel}`,
    MARGIN,
    y,
    "helvetica-bold",
    10,
    PALETTE.primary,
  );
  const ty = y + 9;
  page.fillRect(MARGIN, ty, CONTENT_W, 20, PALETTE.primary);
  page.text("DATE", MARGIN + 10, ty + 13, "helvetica-bold", 7.5, PALETTE.white);
  page.text(
    "DESCRIPTION",
    MARGIN + 84,
    ty + 13,
    "helvetica-bold",
    7.5,
    PALETTE.white,
  );
  page.textRight(
    "AMOUNT",
    PAGE_WIDTH - MARGIN - 10,
    ty + 13,
    "helvetica-bold",
    7.5,
    PALETTE.white,
  );
  let rowY = ty + 20;
  for (const [index, entry] of data.activity.entries()) {
    if (index % 2 === 1) {
      page.fillRect(MARGIN, rowY, CONTENT_W, 22, PALETTE.rowAlt);
    }
    page.text(
      formatShortDate(entry.date),
      MARGIN + 10,
      rowY + 14.5,
      "courier",
      8,
      PALETTE.muted,
    );
    page.text(
      entry.description,
      MARGIN + 84,
      rowY + 14.5,
      "helvetica",
      8,
      PALETTE.ink,
    );
    page.textRight(
      formatSignedCents(entry.amountCents),
      PAGE_WIDTH - MARGIN - 10,
      rowY + 14.5,
      "helvetica-bold",
      8.2,
      entry.amountCents > 0 ? PALETTE.credit : PALETTE.ink,
    );
    page.line(
      MARGIN,
      rowY + 22,
      PAGE_WIDTH - MARGIN,
      rowY + 22,
      PALETTE.border,
      0.4,
    );
    rowY += 22;
  }
}

function drawAccountMessages(
  page: PdfPage,
  data: MortgageStatementData,
  msgY: number,
): void {
  const { spec } = data;
  const paragraphs = [
    `1. Account Status: Your mortgage loan is current with zero past-due balance. Your next scheduled monthly payment of ${formatCents(monthlyPaymentCents(spec))} will draft automatically on ${formatLongDate(spec.paymentDueDate)}.`,
    `2. Insurance Verification: Renewal evidence for ${data.insurerName} policy ${data.policyNumber} is on file through ${formatLongDate(data.policyExpirationDate)}. No action is needed from you at this time.`,
    `3. Customer Service & Written Inquiries: Call ${spec.phone} (Mon\u2013Fri, 8 AM \u2013 6 PM PT), visit https://${spec.website}, or write to ${spec.servicer}, ${spec.servicerAddress}.`,
  ];
  const lineCount = paragraphs.reduce(
    (sum, text) =>
      sum + wrapText(text, "helvetica", 8.4, CONTENT_W - 28).length,
    0,
  );
  const boxH = 44 + lineCount * 12 + (paragraphs.length - 1) * 4;
  page.roundedRect(MARGIN, msgY, CONTENT_W, boxH, 5, {
    fill: PALETTE.tint,
    stroke: PALETTE.border,
    lineWidth: 0.75,
  });
  page.text(
    "IMPORTANT ACCOUNT MESSAGES",
    MARGIN + 14,
    msgY + 18,
    "helvetica-bold",
    8.5,
    PALETTE.primary,
  );
  let cursor = msgY + 36;
  for (const text of paragraphs) {
    cursor =
      page.paragraph(
        text,
        MARGIN + 14,
        cursor,
        CONTENT_W - 28,
        "helvetica",
        8.4,
        12,
        PALETTE.ink,
      ) + 4;
  }
}

function drawEscrowAndMessages(
  page: PdfPage,
  data: MortgageStatementData,
): void {
  const { spec } = data;
  page.text(
    "Escrow Account Summary",
    MARGIN,
    72,
    "helvetica-bold",
    10.5,
    PALETTE.primary,
  );
  const annualTotal = spec.annualInsuranceCents + spec.annualPropertyTaxCents;
  const escrowEnd = drawKeyValuePanel(
    page,
    MARGIN,
    82,
    CONTENT_W,
    "ANNUAL ESCROW ITEMS & RESERVE",
    [
      [
        `Homeowners Insurance \u2014 ${data.insurerName} (Policy ${data.policyNumber})`,
        `${formatCents(spec.annualInsuranceCents)} / yr`,
      ],
      [
        `${spec.taxAuthority} Property Taxes (Semi-Annual)`,
        `${formatCents(spec.annualPropertyTaxCents)} / yr`,
      ],
      [
        "Projected Annual Escrow Disbursements",
        `${formatCents(annualTotal)} / yr`,
      ],
      [
        "Monthly Escrow Contribution",
        `${formatCents(spec.escrowDueCents)} / mo`,
      ],
      [
        "Current Escrow Account Balance",
        formatCents(spec.escrowBalanceCents),
        true,
      ],
    ],
  );
  drawAccountMessages(page, data, escrowEnd + 22);
}

function drawCouponRemittanceFields(
  page: PdfPage,
  spec: MortgageStatementPdf,
  boxY: number,
): void {
  const rightX = MARGIN + 300;
  const rightW = CONTENT_W - 314;
  const fields: readonly [string, string][] = [
    ["Payment Due Date", formatShortDate(spec.paymentDueDate)],
    ["Regular Monthly Payment", formatCents(monthlyPaymentCents(spec))],
    ["Additional Principal", "$ ____________"],
    ["Additional Escrow", "$ ____________"],
    ["Total Enclosed", "$ ____________"],
  ];
  let fy = boxY + 46;
  for (const [label, value] of fields) {
    page.text(label, rightX, fy, "helvetica", 8.3, PALETTE.ink);
    page.textRight(
      value,
      rightX + rightW,
      fy,
      "courier-bold",
      8.5,
      PALETTE.primary,
    );
    fy += 22;
  }
  page.fillRect(MARGIN + 12, boxY + 164, CONTENT_W - 24, 22, PALETTE.tint);
  const loanDigits = spec.loanNumber
    .replace(/\D/gu, "")
    .slice(-6)
    .padStart(6, "0");
  const dueCompact = spec.paymentDueDate.replaceAll("-", "");
  const amtCompact = String(monthlyPaymentCents(spec)).padStart(8, "0");
  page.textCenter(
    `0000  ${loanDigits}  ${dueCompact}  ${amtCompact}  00000000`,
    PAGE_WIDTH / 2,
    boxY + 178.5,
    "courier-bold",
    9.5,
    PALETTE.ink,
  );
}

function drawCouponPayee(
  page: PdfPage,
  data: MortgageStatementData,
  boxY: number,
): void {
  const { spec } = data;
  page.text(
    data.borrowerNames,
    MARGIN + 14,
    boxY + 46,
    "helvetica-bold",
    9.5,
    PALETTE.ink,
  );
  let ay = boxY + 60;
  for (const line of data.propertyAddress) {
    page.text(line, MARGIN + 14, ay, "helvetica", 8.5, PALETTE.muted);
    ay += 12.5;
  }
  page.text(
    "MAKE CHECK PAYABLE TO:",
    MARGIN + 14,
    boxY + 104,
    "helvetica-bold",
    7,
    PALETTE.accent,
  );
  page.text(
    spec.servicer,
    MARGIN + 14,
    boxY + 117,
    "helvetica-bold",
    8.5,
    PALETTE.ink,
  );
  page.text(
    spec.servicerAddress,
    MARGIN + 14,
    boxY + 129,
    "helvetica",
    8,
    PALETTE.muted,
  );
}

function drawPaymentCoupon(page: PdfPage, data: MortgageStatementData): void {
  const { spec } = data;
  const tearY = 516;
  page.line(
    MARGIN,
    tearY,
    PAGE_WIDTH - MARGIN,
    tearY,
    PALETTE.muted,
    0.8,
    [5, 4],
  );
  page.textCenter(
    "DETACH AND RETURN BOTTOM PORTION WITH CHECK IF PAYING BY MAIL (NOT REQUIRED FOR AUTOPAY)",
    PAGE_WIDTH / 2,
    tearY - 7,
    "helvetica-bold",
    6.8,
    PALETTE.muted,
  );

  const boxY = tearY + 18;
  page.fillRect(MARGIN, boxY, CONTENT_W, 198, PALETTE.white);
  page.fillRect(MARGIN, boxY, CONTENT_W, 24, PALETTE.primary);
  page.strokeRect(MARGIN, boxY, CONTENT_W, 198, PALETTE.primary, 0.9);
  page.text(
    "MORTGAGE PAYMENT COUPON",
    MARGIN + 12,
    boxY + 15.5,
    "helvetica-bold",
    8.5,
    PALETTE.white,
  );
  page.textRight(
    `LOAN # ${spec.loanNumber}`,
    PAGE_WIDTH - MARGIN - 12,
    boxY + 15.5,
    "courier-bold",
    8.5,
    PALETTE.white,
  );
  drawCouponPayee(page, data, boxY);
  drawCouponRemittanceFields(page, spec, boxY);
}

export function renderMortgageStatement(
  data: MortgageStatementData,
): RenderedPdf {
  const { spec } = data;
  const doc = new PdfDocument();

  const page1 = doc.addPage();
  drawHeader(page1, data);
  drawBorrowerAndDue(page1, data);

  const colW = (CONTENT_W - 14) / 2;
  const leftEnd = drawKeyValuePanel(
    page1,
    MARGIN,
    182,
    colW,
    "ACCOUNT INFORMATION",
    [
      ["Outstanding Principal", formatCents(spec.principalBalanceCents)],
      ["Interest Rate", `${spec.interestRatePercent}% (Fixed)`],
      ["Loan Type", spec.loanType],
      ["Maturity Date", formatShortDate(spec.maturityDate)],
      ["Escrow Balance", formatCents(spec.escrowBalanceCents)],
      ["Prepayment Penalty", "None"],
    ],
  );
  drawKeyValuePanel(
    page1,
    MARGIN + colW + 14,
    182,
    colW,
    "EXPLANATION OF AMOUNT DUE",
    [
      ["Principal", formatCents(spec.principalDueCents)],
      ["Interest", formatCents(spec.interestDueCents)],
      ["Escrow (Taxes & Insurance)", formatCents(spec.escrowDueCents)],
      ["Regular Monthly Payment", formatCents(monthlyPaymentCents(spec))],
      ["Overdue Payment / Fees", "$0.00"],
      ["Total Amount Due", formatCents(monthlyPaymentCents(spec)), true],
    ],
  );
  const afterPast = drawPastPayments(page1, spec, leftEnd + 20);
  drawActivity(page1, data, afterPast + 22);
  drawFooter(page1, spec, 1, 2);

  const page2 = doc.addPage();
  page2.fillRect(0, 0, PAGE_WIDTH, 8, PALETTE.primary);
  page2.text(
    `${spec.servicer}  \u2014  Periodic Mortgage Statement`,
    MARGIN,
    34,
    "helvetica-bold",
    10,
    PALETTE.primary,
  );
  const statementDate = spec.issuedAt.slice(0, 10);
  page2.textRight(
    `Loan # ${spec.loanNumber}  \u2022  ${formatShortDate(statementDate)}`,
    PAGE_WIDTH - MARGIN,
    34,
    "helvetica",
    8.5,
    PALETTE.muted,
  );
  page2.line(MARGIN, 44, PAGE_WIDTH - MARGIN, 44, PALETTE.border, 0.8);

  drawEscrowAndMessages(page2, data);
  drawPaymentCoupon(page2, data);
  drawFooter(page2, spec, 2, 2);

  return doc.encode({
    title: spec.fileName.replace(/\.pdf$/u, ""),
    author: spec.servicer,
    subject: `Periodic Mortgage Statement for Loan ${spec.loanNumber}`,
    issuedAt: spec.issuedAt,
  });
}

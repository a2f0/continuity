import type { BankStatementPdf } from "../../canon/pdfTypes";
import {
  hexRgb,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  PdfDocument,
  type PdfPage,
  type RenderedPdf,
} from "./document";
import { drawAlderGroveEmblem } from "./emblems";
import {
  formatCents,
  formatLongDate,
  formatMonthDay,
  formatShortDate,
  formatSignedCents,
} from "./format";

export interface BankStatementData {
  readonly bankName: string;
  readonly holderName: string;
  readonly holderAddress: readonly string[];
  readonly employerName?: string;
  readonly cardLastFour?: string;
  readonly spec: BankStatementPdf;
}

interface LedgerRow {
  readonly date: string;
  readonly description: string;
  readonly category: string;
  readonly amountCents: number;
  readonly balanceCents: number;
}

const MARGIN = 44;
const CONTENT_W = PAGE_WIDTH - MARGIN * 2;
const PAGE_ONE_ROWS = 9;

const PALETTE = {
  primary: hexRgb("#1B3B30"),
  accent: hexRgb("#4F7E6C"),
  tint: hexRgb("#F3F7F5"),
  rowAlt: hexRgb("#F8FAF9"),
  border: hexRgb("#D2DDD7"),
  ink: hexRgb("#1A2320"),
  muted: hexRgb("#5C6B65"),
  white: hexRgb("#FFFFFF"),
  credit: hexRgb("#1E6B47"),
  debit: hexRgb("#24302B"),
};

function enrichDescription(
  description: string,
  category: string,
  data: BankStatementData,
): string {
  if (category === "Payroll" && data.employerName) {
    return `${data.employerName} - ${description}`;
  }
  if (category === "Credit Card" && data.cardLastFour) {
    return `${description} (Ending ${data.cardLastFour})`;
  }
  return description;
}

function buildLedger(data: BankStatementData): {
  readonly rows: readonly LedgerRow[];
  readonly depositsCents: number;
  readonly withdrawalsCents: number;
  readonly endingBalanceCents: number;
} {
  let balance = data.spec.openingBalanceCents;
  let depositsCents = 0;
  let withdrawalsCents = 0;
  const rows: LedgerRow[] = [];
  for (const tx of data.spec.transactions) {
    balance += tx.amountCents;
    if (tx.amountCents > 0) depositsCents += tx.amountCents;
    else withdrawalsCents += Math.abs(tx.amountCents);
    rows.push({
      date: tx.date,
      description: enrichDescription(tx.description, tx.category, data),
      category: tx.category,
      amountCents: tx.amountCents,
      balanceCents: balance,
    });
  }
  return { rows, depositsCents, withdrawalsCents, endingBalanceCents: balance };
}

function drawFooter(
  page: PdfPage,
  data: BankStatementData,
  pageNum: number,
  totalPages: number,
): void {
  const y = PAGE_HEIGHT - 36;
  page.line(MARGIN, y - 12, PAGE_WIDTH - MARGIN, y - 12, PALETTE.border, 0.6);
  page.text(
    `${data.bankName}  \u2022  ${data.spec.phone}  \u2022  https://${data.spec.website}`,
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

function drawPageOneHeader(page: PdfPage, data: BankStatementData): void {
  page.fillRect(0, 0, PAGE_WIDTH, 8, PALETTE.primary);
  drawAlderGroveEmblem(
    page,
    MARGIN,
    28,
    36,
    PALETTE.primary,
    PALETTE.accent,
    PALETTE.white,
  );
  page.text(
    data.bankName,
    MARGIN + 46,
    44,
    "helvetica-bold",
    16,
    PALETTE.primary,
  );
  page.text(
    data.spec.branchAddress,
    MARGIN + 46,
    58,
    "helvetica",
    8,
    PALETTE.muted,
  );
  page.textRight(
    "MONTHLY STATEMENT",
    PAGE_WIDTH - MARGIN,
    40,
    "helvetica-bold",
    11,
    PALETTE.primary,
  );
  const period = `${formatShortDate(data.spec.periodStart)} \u2013 ${formatShortDate(data.spec.periodEnd)}`;
  page.textRight(
    period,
    PAGE_WIDTH - MARGIN,
    53,
    "helvetica",
    8.5,
    PALETTE.ink,
  );
  page.textRight(
    `Statement # ${data.spec.statementNumber}`,
    PAGE_WIDTH - MARGIN,
    64,
    "courier",
    7.5,
    PALETTE.muted,
  );
  page.line(MARGIN, 78, PAGE_WIDTH - MARGIN, 78, PALETTE.border, 0.8);
}

function drawAccountBand(page: PdfPage, data: BankStatementData): void {
  const y = 94;
  page.text("ACCOUNT HOLDER", MARGIN, y, "helvetica-bold", 7.5, PALETTE.accent);
  page.text(data.holderName, MARGIN, y + 15, "helvetica-bold", 11, PALETTE.ink);
  let addrY = y + 29;
  for (const line of data.holderAddress) {
    page.text(line, MARGIN, addrY, "helvetica", 9, PALETTE.muted);
    addrY += 13;
  }

  const boxW = 248;
  const boxX = PAGE_WIDTH - MARGIN - boxW;
  page.roundedRect(boxX, y - 8, boxW, 66, 5, {
    fill: PALETTE.tint,
    stroke: PALETTE.border,
    lineWidth: 0.7,
  });
  const pairs: readonly [string, string][] = [
    ["Account Type", data.spec.accountType],
    ["Account Number", data.spec.accountNumber],
    ["Routing Number", data.spec.routingNumber],
    ["Statement Date", formatLongDate(data.spec.issuedAt.slice(0, 10))],
  ];
  let rowY = y + 6;
  for (const [label, value] of pairs) {
    page.text(label, boxX + 12, rowY, "helvetica", 8, PALETTE.muted);
    page.textRight(
      value,
      boxX + boxW - 12,
      rowY,
      "helvetica-bold",
      8.5,
      PALETTE.ink,
    );
    rowY += 14.5;
  }
}

function drawSummaryCards(
  page: PdfPage,
  openingCents: number,
  depositsCents: number,
  withdrawalsCents: number,
  endingCents: number,
): void {
  const y = 172;
  const gap = 10;
  const cardW = (CONTENT_W - gap * 3) / 4;
  const cards: readonly [string, string, boolean][] = [
    ["BEGINNING BALANCE", formatCents(openingCents), false],
    ["DEPOSITS & CREDITS", `+${formatCents(depositsCents)}`, false],
    ["WITHDRAWALS & DEBITS", `-${formatCents(withdrawalsCents)}`, false],
    ["ENDING BALANCE", formatCents(endingCents), true],
  ];
  for (const [index, [label, value, highlight]] of cards.entries()) {
    const cx = MARGIN + index * (cardW + gap);
    page.roundedRect(cx, y, cardW, 52, 5, {
      fill: highlight ? PALETTE.primary : PALETTE.white,
      stroke: highlight ? PALETTE.primary : PALETTE.border,
      lineWidth: 0.75,
    });
    page.text(
      label,
      cx + 10,
      y + 16,
      "helvetica-bold",
      6.8,
      highlight ? PALETTE.border : PALETTE.muted,
    );
    page.text(
      value,
      cx + 10,
      y + 38,
      "helvetica-bold",
      13.5,
      highlight ? PALETTE.white : PALETTE.ink,
    );
  }
}

const TABLE_COL = {
  date: MARGIN + 8,
  desc: MARGIN + 56,
  cat: MARGIN + 300,
  amt: MARGIN + 432,
  bal: PAGE_WIDTH - MARGIN - 8,
} as const;

function drawTransactionHeader(
  page: PdfPage,
  heading: string,
  startY: number,
): number {
  page.text(heading, MARGIN, startY, "helvetica-bold", 10.5, PALETTE.primary);
  const headY = startY + 10;
  page.fillRect(MARGIN, headY, CONTENT_W, 22, PALETTE.primary);
  const labels: readonly [string, number, boolean][] = [
    ["DATE", TABLE_COL.date, false],
    ["DESCRIPTION", TABLE_COL.desc, false],
    ["CATEGORY", TABLE_COL.cat, false],
    ["AMOUNT", TABLE_COL.amt, true],
    ["BALANCE", TABLE_COL.bal, true],
  ];
  for (const [label, x, right] of labels) {
    if (right) {
      page.textRight(
        label,
        x,
        headY + 14,
        "helvetica-bold",
        7.5,
        PALETTE.white,
      );
    } else {
      page.text(label, x, headY + 14, "helvetica-bold", 7.5, PALETTE.white);
    }
  }
  return headY + 22;
}

function drawLedgerRow(
  page: PdfPage,
  row: LedgerRow,
  index: number,
  y: number,
): number {
  if (index % 2 === 1) {
    page.fillRect(MARGIN, y, CONTENT_W, 25, PALETTE.rowAlt);
  }
  page.text(
    formatMonthDay(row.date),
    TABLE_COL.date,
    y + 16,
    "courier",
    8.5,
    PALETTE.muted,
  );
  page.text(
    row.description,
    TABLE_COL.desc,
    y + 16,
    "helvetica",
    8.5,
    PALETTE.ink,
  );
  page.text(row.category, TABLE_COL.cat, y + 16, "helvetica", 8, PALETTE.muted);
  page.textRight(
    formatSignedCents(row.amountCents),
    TABLE_COL.amt,
    y + 16,
    "helvetica-bold",
    8.5,
    row.amountCents > 0 ? PALETTE.credit : PALETTE.debit,
  );
  page.textRight(
    formatCents(row.balanceCents),
    TABLE_COL.bal,
    y + 16,
    "helvetica",
    8.5,
    PALETTE.ink,
  );
  page.line(MARGIN, y + 25, PAGE_WIDTH - MARGIN, y + 25, PALETTE.border, 0.4);
  return y + 25;
}

function drawTransactionTable(
  page: PdfPage,
  heading: string,
  rows: readonly LedgerRow[],
  startY: number,
  openingRow?: { readonly date: string; readonly balanceCents: number },
  closingBalanceCents?: number,
): number {
  let y = drawTransactionHeader(page, heading, startY);
  if (openingRow) {
    page.fillRect(MARGIN, y, CONTENT_W, 24, PALETTE.tint);
    page.text(
      formatMonthDay(openingRow.date),
      TABLE_COL.date,
      y + 15.5,
      "courier",
      8.5,
      PALETTE.muted,
    );
    page.text(
      "Beginning Balance",
      TABLE_COL.desc,
      y + 15.5,
      "helvetica-oblique",
      8.5,
      PALETTE.muted,
    );
    page.textRight(
      formatCents(openingRow.balanceCents),
      TABLE_COL.bal,
      y + 15.5,
      "helvetica-bold",
      8.5,
      PALETTE.ink,
    );
    y += 24;
  }
  for (const [index, row] of rows.entries()) {
    y = drawLedgerRow(page, row, index, y);
  }
  if (closingBalanceCents !== undefined) {
    page.fillRect(MARGIN, y, CONTENT_W, 26, PALETTE.tint);
    page.text(
      "Ending Balance",
      TABLE_COL.desc,
      y + 17,
      "helvetica-bold",
      9,
      PALETTE.primary,
    );
    page.textRight(
      formatCents(closingBalanceCents),
      TABLE_COL.bal,
      y + 17,
      "helvetica-bold",
      9.5,
      PALETTE.primary,
    );
    page.line(MARGIN, y + 26, PAGE_WIDTH - MARGIN, y + 26, PALETTE.primary, 1);
    y += 26;
  }
  return y;
}

function drawCategoryBreakdown(
  page: PdfPage,
  data: BankStatementData,
  withdrawalsCents: number,
  y: number,
): number {
  const totals = new Map<string, number>();
  for (const tx of data.spec.transactions) {
    if (tx.amountCents < 0) {
      totals.set(
        tx.category,
        (totals.get(tx.category) ?? 0) + Math.abs(tx.amountCents),
      );
    }
  }
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const boxW = 270;
  const boxH = Math.max(216, 34 + ranked.length * 22);
  page.roundedRect(MARGIN, y, boxW, boxH, 5, {
    fill: PALETTE.white,
    stroke: PALETTE.border,
    lineWidth: 0.75,
  });
  page.text(
    "SPENDING BY CATEGORY",
    MARGIN + 12,
    y + 18,
    "helvetica-bold",
    8,
    PALETTE.primary,
  );
  let rowY = y + 36;
  for (const [category, cents] of ranked) {
    const share = withdrawalsCents > 0 ? cents / withdrawalsCents : 0;
    page.text(category, MARGIN + 12, rowY, "helvetica", 8, PALETTE.ink);
    page.fillRect(MARGIN + 84, rowY - 7, 102, 7, PALETTE.tint);
    page.fillRect(
      MARGIN + 84,
      rowY - 7,
      Math.max(4, Math.round(102 * share)),
      7,
      PALETTE.accent,
    );
    page.textRight(
      formatCents(cents),
      MARGIN + boxW - 12,
      rowY,
      "helvetica-bold",
      8,
      PALETTE.ink,
    );
    rowY += 22;
  }
  return boxH;
}

function drawNoticesCard(
  page: PdfPage,
  data: BankStatementData,
  y: number,
  boxH: number,
): void {
  const x = MARGIN + 286;
  const w = CONTENT_W - 286;
  page.roundedRect(x, y, w, boxH, 5, {
    fill: PALETTE.tint,
    stroke: PALETTE.border,
    lineWidth: 0.75,
  });
  page.text(
    "ACCOUNT NOTICES & SUPPORT",
    x + 14,
    y + 18,
    "helvetica-bold",
    8,
    PALETTE.primary,
  );
  let cursor = page.paragraph(
    "Please review your statement promptly and report any unauthorized item or billing discrepancy within 60 days of the statement date.",
    x + 14,
    y + 36,
    w - 28,
    "helvetica",
    8,
    11.5,
    PALETTE.ink,
  );
  cursor += 6;
  const cardText = data.cardLastFour
    ? `Your linked ${data.bankName} card ending in ${data.cardLastFour} is enrolled in monthly full-balance AutoPay from account ${data.spec.accountNumber}.`
    : `Account ${data.spec.accountNumber} is enrolled in paperless monthly statements.`;
  cursor = page.paragraph(
    cardText,
    x + 14,
    cursor,
    w - 28,
    "helvetica",
    8,
    11.5,
    PALETTE.ink,
  );
  cursor += 10;
  page.line(x + 14, cursor - 4, x + w - 14, cursor - 4, PALETTE.border, 0.6);
  page.text(
    "Member Services",
    x + 14,
    cursor + 10,
    "helvetica-bold",
    8,
    PALETTE.primary,
  );
  page.text(
    `Phone: ${data.spec.phone} (Mon\u2013Sat, 7 AM \u2013 7 PM PT)`,
    x + 14,
    cursor + 23,
    "helvetica",
    7.8,
    PALETTE.muted,
  );
  page.text(
    `Online: https://${data.spec.website}`,
    x + 14,
    cursor + 35,
    "helvetica",
    7.8,
    PALETTE.muted,
  );
  page.text(
    "Deposits insured by Cascadia Deposit Insurance Corp.",
    x + 14,
    cursor + 50,
    "helvetica-oblique",
    7.3,
    PALETTE.muted,
  );
}

export function renderBankStatement(data: BankStatementData): RenderedPdf {
  const { rows, depositsCents, withdrawalsCents, endingBalanceCents } =
    buildLedger(data);
  const doc = new PdfDocument();

  const page1 = doc.addPage();
  drawPageOneHeader(page1, data);
  drawAccountBand(page1, data);
  drawSummaryCards(
    page1,
    data.spec.openingBalanceCents,
    depositsCents,
    withdrawalsCents,
    endingBalanceCents,
  );
  const firstBatch = rows.slice(0, PAGE_ONE_ROWS);
  const secondBatch = rows.slice(PAGE_ONE_ROWS);
  drawTransactionTable(page1, "Transaction Activity", firstBatch, 248, {
    date: data.spec.periodStart,
    balanceCents: data.spec.openingBalanceCents,
  });
  page1.textRight(
    "Continued on next page",
    PAGE_WIDTH - MARGIN,
    PAGE_HEIGHT - 64,
    "helvetica-oblique",
    8,
    PALETTE.muted,
  );
  drawFooter(page1, data, 1, 2);

  const page2 = doc.addPage();
  page2.fillRect(0, 0, PAGE_WIDTH, 8, PALETTE.primary);
  page2.text(
    `${data.bankName}  \u2014  ${data.spec.accountType}`,
    MARGIN,
    34,
    "helvetica-bold",
    10,
    PALETTE.primary,
  );
  page2.textRight(
    `Account ${data.spec.accountNumber}  \u2022  ${formatShortDate(data.spec.periodStart)} \u2013 ${formatShortDate(data.spec.periodEnd)}`,
    PAGE_WIDTH - MARGIN,
    34,
    "helvetica",
    8.5,
    PALETTE.muted,
  );
  page2.line(MARGIN, 44, PAGE_WIDTH - MARGIN, 44, PALETTE.border, 0.8);

  const afterTable = drawTransactionTable(
    page2,
    "Transaction Activity (Continued)",
    secondBatch,
    66,
    undefined,
    endingBalanceCents,
  );
  const summaryY = afterTable + 24;
  const cardH = drawCategoryBreakdown(page2, data, withdrawalsCents, summaryY);
  drawNoticesCard(page2, data, summaryY, cardH);
  drawFooter(page2, data, 2, 2);

  return doc.encode({
    title: data.spec.fileName.replace(/\.pdf$/u, ""),
    author: data.bankName,
    subject: `${data.spec.accountType} Monthly Statement (${data.spec.periodStart} to ${data.spec.periodEnd})`,
    issuedAt: data.spec.issuedAt,
  });
}

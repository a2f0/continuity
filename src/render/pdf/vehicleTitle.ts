import type { Vehicle } from "../../canon/householdTypes";
import type { VehicleTitlePdf } from "../../canon/pdfTypes";
import {
  hexRgb,
  PAGE_WIDTH,
  PdfDocument,
  type PdfPage,
  type RenderedPdf,
} from "./document";
import { drawCountyClerkSeal, drawHandwrittenSignature } from "./emblems";
import { formatLongDate } from "./format";

export interface VehicleTitleInput {
  readonly stateName: string;
  readonly ownerNames: string;
  readonly ownerAddress: readonly string[];
  readonly vehicle: Vehicle;
  readonly spec: VehicleTitlePdf;
}

const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const INK = hexRgb("#1e2421");
const MUTED = hexRgb("#55605b");
const NAVY = hexRgb("#1e364c");
const GOLD = hexRgb("#9f7b2f");
const BORDER = hexRgb("#c5ced4");
const SURFACE = hexRgb("#f5f7f9");
const TINT = hexRgb("#e7edf2");
const WHITE = hexRgb("#ffffff");

function drawHeader(page: PdfPage, input: VehicleTitleInput): void {
  const { stateName, spec } = input;
  page.fillRect(0, 0, PAGE_WIDTH, 120, NAVY);
  page.fillRect(0, 115, PAGE_WIDTH, 5, GOLD);
  page.text(
    `STATE OF ${stateName.toUpperCase()}`,
    MARGIN,
    40,
    "times-bold",
    11,
    TINT,
  );
  page.text(
    "CERTIFICATE OF VEHICLE TITLE",
    MARGIN,
    66,
    "times-bold",
    17.5,
    WHITE,
  );
  page.text(spec.office, MARGIN, 90, "helvetica", 10.5, TINT);
  page.textRight(
    `TITLE # ${spec.titleNumber}`,
    PAGE_WIDTH - MARGIN,
    64,
    "courier-bold",
    11,
    WHITE,
  );
  page.textRight(
    `ISSUED ${spec.issuedAt.slice(0, 10)}`,
    PAGE_WIDTH - MARGIN,
    86,
    "courier",
    9.5,
    TINT,
  );
}

function drawVehicleGrid(
  page: PdfPage,
  startY: number,
  vehicle: Vehicle,
  spec: VehicleTitlePdf,
): number {
  let y = startY;
  page.text("VEHICLE DESCRIPTION", MARGIN, y, "helvetica-bold", 10, NAVY);
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, NAVY, 1.1);
  y += 22;

  const rows: readonly (readonly [string, string, string, string])[] = [
    [
      "Vehicle Identification Number (VIN)",
      vehicle.vin,
      "Title Number",
      spec.titleNumber,
    ],
    [
      "Model Year / Make",
      `${vehicle.year} ${vehicle.make}`,
      "Model",
      vehicle.model,
    ],
    ["Body Style", spec.bodyStyle, "Primary Color", spec.color],
    [
      "Odometer at Purchase",
      spec.odometerAtPurchase,
      "Title Status",
      spec.titleStatus,
    ],
    [
      "Purchase Date",
      formatLongDate(vehicle.purchaseDate),
      "Seller / Dealer",
      vehicle.seller,
    ],
  ];
  const half = CONTENT_WIDTH / 2;
  for (const [l1, v1, l2, v2] of rows) {
    page.text(l1.toUpperCase(), MARGIN, y, "helvetica-bold", 7.5, MUTED);
    page.text(
      v1,
      MARGIN,
      y + 15,
      l1.includes("VIN") ? "courier-bold" : "helvetica",
      10.5,
      INK,
    );
    page.text(l2.toUpperCase(), MARGIN + half, y, "helvetica-bold", 7.5, MUTED);
    page.text(
      v2,
      MARGIN + half,
      y + 15,
      l2 === "Title Number" ? "courier-bold" : "helvetica",
      10.5,
      INK,
    );
    page.line(MARGIN, y + 24, PAGE_WIDTH - MARGIN, y + 24, BORDER, 0.5);
    y += 34;
  }
  return y + 14;
}

function drawOwnerCards(
  page: PdfPage,
  startY: number,
  input: VehicleTitleInput,
): number {
  const { ownerNames, ownerAddress, spec } = input;
  let y = startY;
  page.text(
    "LEGAL OWNER(S) & LIENHOLDER",
    MARGIN,
    y,
    "helvetica-bold",
    10,
    NAVY,
  );
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, NAVY, 1.1);
  y += 22;

  const half = CONTENT_WIDTH / 2;
  page.roundedRect(MARGIN, y, half - 8, 90, 6, {
    fill: SURFACE,
    stroke: BORDER,
    lineWidth: 0.75,
  });
  page.text(
    "OWNER(S) OF RECORD",
    MARGIN + 14,
    y + 20,
    "helvetica-bold",
    7.5,
    MUTED,
  );
  page.text(ownerNames, MARGIN + 14, y + 38, "helvetica-bold", 11, INK);
  let addrY = y + 54;
  for (const line of ownerAddress) {
    page.text(line, MARGIN + 14, addrY, "helvetica", 9.5, INK);
    addrY += 13;
  }

  page.roundedRect(MARGIN + half + 8, y, half - 8, 90, 6, {
    fill: SURFACE,
    stroke: BORDER,
    lineWidth: 0.75,
  });
  page.text(
    "LIENHOLDER",
    MARGIN + half + 22,
    y + 20,
    "helvetica-bold",
    7.5,
    MUTED,
  );
  page.text(
    spec.lienholder,
    MARGIN + half + 22,
    y + 40,
    "helvetica-bold",
    11,
    INK,
  );
  page.text(
    `Issue Date: ${formatLongDate(spec.issuedAt.slice(0, 10))}`,
    MARGIN + half + 22,
    y + 62,
    "helvetica",
    9.5,
    MUTED,
  );
  return y + 118;
}

function drawTitleAttestation(
  page: PdfPage,
  y: number,
  input: VehicleTitleInput,
): void {
  const { stateName, spec } = input;
  page.paragraph(
    `The ${spec.office} certifies that the owner(s) named above hold legal title to the described motor vehicle subject only to any lien recorded on this certificate. Store this title in a secure place; do not keep it in the vehicle.`,
    MARGIN,
    y,
    CONTENT_WIDTH - 110,
    "helvetica",
    8.5,
    12.5,
    MUTED,
  );
  drawHandwrittenSignature(
    page,
    MARGIN,
    y + 52,
    160,
    24,
    spec.directorName,
    NAVY,
    true,
  );
  page.text(
    `${spec.directorName}, Director of Licensing`,
    MARGIN,
    y + 88,
    "helvetica",
    8.5,
    MUTED,
  );
  drawCountyClerkSeal(
    page,
    PAGE_WIDTH - MARGIN - 42,
    y + 40,
    36,
    "DMV",
    stateName,
    NAVY,
    TINT,
    "CERTIFICATE",
    "OF TITLE",
  );
  page.line(MARGIN, 738, PAGE_WIDTH - MARGIN, 738, BORDER, 0.6);
  page.text(
    `${spec.office} | ${spec.titleNumber} | ${spec.phone}`,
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

/** Deterministic 1-page Cascadia DMV Certificate of Vehicle Title PDF. */
export function renderVehicleTitle(input: VehicleTitleInput): RenderedPdf {
  const { vehicle, spec } = input;
  const doc = new PdfDocument();
  const page = doc.addPage();
  drawHeader(page, input);
  const afterVehicle = drawVehicleGrid(page, 146, vehicle, spec);
  const afterOwners = drawOwnerCards(page, afterVehicle, input);
  drawTitleAttestation(page, afterOwners, input);
  return doc.encode({
    title: spec.fileName.replace(/\.pdf$/u, ""),
    author: spec.office,
    subject: `Certificate of Title - ${vehicle.year} ${vehicle.make} ${vehicle.model} (${vehicle.vin})`,
    issuedAt: spec.issuedAt,
  });
}

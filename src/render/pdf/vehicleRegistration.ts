import type { Vehicle } from "../../canon/householdTypes";
import type { VehicleRegistrationPdf } from "../../canon/pdfTypes";
import {
  hexRgb,
  PAGE_WIDTH,
  PdfDocument,
  type PdfPage,
  type RenderedPdf,
} from "./document";
import { drawCountyClerkSeal } from "./emblems";
import { formatLongDate } from "./format";

export interface VehicleRegistrationInput {
  readonly stateName: string;
  readonly ownerNames: string;
  readonly ownerAddress: readonly string[];
  readonly vehicle: Vehicle;
  readonly spec: VehicleRegistrationPdf;
}

const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const INK = hexRgb("#1e2421");
const MUTED = hexRgb("#55605b");
const FOREST = hexRgb("#244c3c");
const ACCENT = hexRgb("#3a725b");
const BORDER = hexRgb("#c8d1cc");
const SURFACE = hexRgb("#f4f6f4");
const TINT = hexRgb("#e8f0ec");
const WHITE = hexRgb("#ffffff");

function drawHeader(page: PdfPage, input: VehicleRegistrationInput): void {
  const { stateName, vehicle, spec } = input;
  page.fillRect(0, 0, PAGE_WIDTH, 118, FOREST);
  page.fillRect(0, 114, PAGE_WIDTH, 4, ACCENT);
  page.text(
    `STATE OF ${stateName.toUpperCase()}`,
    MARGIN,
    42,
    "helvetica-bold",
    10,
    TINT,
  );
  page.text(spec.office, MARGIN, 64, "helvetica-bold", 18, WHITE);
  page.text(
    "CERTIFICATE OF VEHICLE REGISTRATION",
    MARGIN,
    88,
    "helvetica",
    11,
    TINT,
  );
  page.textRight(
    `REG # ${spec.registrationNumber}`,
    PAGE_WIDTH - MARGIN,
    64,
    "courier-bold",
    11,
    WHITE,
  );
  page.textRight(
    `EXPIRES ${vehicle.expirationDate}`,
    PAGE_WIDTH - MARGIN,
    86,
    "courier-bold",
    10,
    TINT,
  );
}

function drawHighlightStrip(
  page: PdfPage,
  y: number,
  vehicle: Vehicle,
  spec: VehicleRegistrationPdf,
): number {
  page.roundedRect(MARGIN, y, CONTENT_WIDTH, 64, 6, {
    fill: SURFACE,
    stroke: BORDER,
    lineWidth: 0.9,
  });
  const colW = CONTENT_WIDTH / 3;
  const highlights: readonly [string, string][] = [
    ["LICENSE PLATE", vehicle.licensePlate],
    ["REGISTRATION CLASS", spec.plateClass],
    ["VALID THROUGH", formatLongDate(vehicle.expirationDate)],
  ];
  for (const [index, [label, value]] of highlights.entries()) {
    const cx = MARGIN + index * colW + 16;
    if (index > 0) {
      page.line(
        MARGIN + index * colW,
        y + 12,
        MARGIN + index * colW,
        y + 52,
        BORDER,
        0.75,
      );
    }
    page.text(label, cx, y + 22, "helvetica-bold", 8, MUTED);
    page.text(
      value,
      cx,
      y + 44,
      index === 0 ? "courier-bold" : "helvetica-bold",
      13,
      INK,
    );
  }
  return y + 88;
}

function drawVehicleDetails(
  page: PdfPage,
  startY: number,
  vehicle: Vehicle,
  spec: VehicleRegistrationPdf,
): number {
  let y = startY;
  page.text("VEHICLE IDENTIFICATION", MARGIN, y, "helvetica-bold", 10, FOREST);
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, FOREST, 1.1);
  y += 22;

  const rows: readonly (readonly [string, string, string, string])[] = [
    ["Model Year", vehicle.year, "Make", vehicle.make],
    ["Model", vehicle.model, "Body Style", spec.bodyStyle],
    [
      "Primary Color",
      spec.color,
      "Registered Region",
      vehicle.registrationRegion,
    ],
    [
      "VIN",
      vehicle.vin,
      "Issued Date",
      formatLongDate(spec.issuedAt.slice(0, 10)),
    ],
  ];
  const half = CONTENT_WIDTH / 2;
  for (const [l1, v1, l2, v2] of rows) {
    page.text(l1.toUpperCase(), MARGIN, y, "helvetica-bold", 7.5, MUTED);
    page.text(
      v1,
      MARGIN,
      y + 15,
      l1 === "VIN" ? "courier-bold" : "helvetica",
      10.5,
      INK,
    );
    page.text(l2.toUpperCase(), MARGIN + half, y, "helvetica-bold", 7.5, MUTED);
    page.text(v2, MARGIN + half, y + 15, "helvetica", 10.5, INK);
    page.line(MARGIN, y + 24, PAGE_WIDTH - MARGIN, y + 24, BORDER, 0.5);
    y += 34;
  }
  return y + 16;
}

function drawOwnerAndAuthority(
  page: PdfPage,
  startY: number,
  input: VehicleRegistrationInput,
): void {
  const { stateName, ownerNames, ownerAddress, spec } = input;
  let y = startY;
  page.text("REGISTERED OWNER(S)", MARGIN, y, "helvetica-bold", 10, FOREST);
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, FOREST, 1.1);
  y += 24;
  page.roundedRect(MARGIN, y, CONTENT_WIDTH, 88, 6, {
    fill: SURFACE,
    stroke: BORDER,
    lineWidth: 0.75,
  });
  page.text(
    "OWNER OF RECORD",
    MARGIN + 16,
    y + 22,
    "helvetica-bold",
    7.5,
    MUTED,
  );
  page.text(ownerNames, MARGIN + 16, y + 40, "helvetica-bold", 12, INK);
  let addrY = y + 58;
  for (const line of ownerAddress) {
    page.text(line, MARGIN + 16, addrY, "helvetica", 10, INK);
    addrY += 14;
  }

  y += 116;
  page.text("ISSUING AUTHORITY", MARGIN, y, "helvetica-bold", 10, FOREST);
  page.line(MARGIN, y + 6, PAGE_WIDTH - MARGIN, y + 6, FOREST, 1.1);
  y += 24;
  page.text(spec.office, MARGIN, y, "helvetica-bold", 10.5, INK);
  page.text(spec.officeAddress, MARGIN, y + 16, "helvetica", 9.5, MUTED);
  page.text(
    `Phone: ${spec.phone}   Web: https://${spec.website}`,
    MARGIN,
    y + 32,
    "helvetica",
    9.5,
    MUTED,
  );
  page.paragraph(
    `Keep this certificate inside the registered vehicle or carry a legible digital copy when operating on public roadways within the State of ${stateName}. Notify the Department within 30 days of any change of residence or ownership transfer.`,
    MARGIN,
    y + 54,
    CONTENT_WIDTH - 110,
    "helvetica",
    8.5,
    12.5,
    MUTED,
  );
  drawCountyClerkSeal(
    page,
    PAGE_WIDTH - MARGIN - 42,
    y + 42,
    36,
    "DMV",
    stateName,
    FOREST,
    TINT,
    "MOTOR VEHICLES",
    "REGISTRY",
  );

  page.line(MARGIN, 738, PAGE_WIDTH - MARGIN, 738, BORDER, 0.6);
  page.text(
    `${spec.office} | ${spec.registrationNumber}`,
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

/** Deterministic 1-page Cascadia DMV Vehicle Registration Certificate PDF. */
export function renderVehicleRegistration(
  input: VehicleRegistrationInput,
): RenderedPdf {
  const { vehicle, spec } = input;
  const doc = new PdfDocument();
  const page = doc.addPage();
  drawHeader(page, input);
  const afterStrip = drawHighlightStrip(page, 142, vehicle, spec);
  const afterVehicle = drawVehicleDetails(page, afterStrip, vehicle, spec);
  drawOwnerAndAuthority(page, afterVehicle, input);
  return doc.encode({
    title: spec.fileName.replace(/\.pdf$/u, ""),
    author: spec.office,
    subject: `Vehicle Registration - ${vehicle.year} ${vehicle.make} ${vehicle.model} (${vehicle.licensePlate})`,
    issuedAt: spec.issuedAt,
  });
}

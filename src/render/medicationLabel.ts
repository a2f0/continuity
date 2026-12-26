import { code128, quietZone } from "./barcode";
import type { CardArt } from "./card";
import { FONT } from "./fonts";
import type { FrameSize } from "./scanFrame";
import { el, fitSize, text, upper } from "./svg";

export interface MedicationLabelFields {
  readonly medicationName?: string;
  readonly strength?: string;
  readonly dosageForm?: string;
  readonly directions?: string;
  readonly patientName?: string;
  readonly prescriber?: string;
  readonly pharmacy?: string;
  readonly pharmacyAddress?: string;
  readonly pharmacyPhone?: string;
  readonly prescriptionNumber?: string;
  readonly filledDate?: string;
  readonly refillsRemaining?: string;
  readonly startDate?: string;
  readonly endDate?: string;
}

/** Standard pharmacy prescription vial label proportions (mm). */
export const MEDICATION_LABEL: FrameSize = {
  width: 96,
  height: 54,
  radius: 2,
};

function wrapLines(content: string, maxChars: number): string[] {
  const words = content.trim().split(/\s+/u).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function labelHeader(
  pharmacy: string,
  rxNumber: string,
  contactLine: string,
): string {
  return [
    el("rect", {
      width: MEDICATION_LABEL.width,
      height: MEDICATION_LABEL.height,
      rx: MEDICATION_LABEL.radius,
      fill: "#fffdf9",
    }),
    el("rect", {
      width: MEDICATION_LABEL.width,
      height: 11.2,
      fill: "#1d4b46",
    }),
    text(4.8, 5.2, upper(pharmacy), {
      family: FONT.sans,
      size: 3.1,
      weight: 700,
      fill: "#ffffff",
      letterSpacing: 0.25,
    }),
    ...(contactLine
      ? [
          text(4.8, 8.9, contactLine, {
            family: FONT.sans,
            size: fitSize(contactLine, 62, 1.5, 0.5),
            fill: "#cfe3df",
          }),
        ]
      : []),
    ...(rxNumber
      ? [
          text(MEDICATION_LABEL.width - 4.8, 5.8, `RX # ${rxNumber}`, {
            family: FONT.mono,
            size: 2.2,
            weight: 600,
            fill: "#ffffff",
            anchor: "end",
          }),
        ]
      : []),
  ].join("");
}

function labelFooter(
  prescriber: string,
  statusNote: string,
  rxNumber: string,
): string {
  return [
    text(4.8, 39.4, `PRESCRIBER: ${prescriber}`, {
      family: FONT.sans,
      size: 1.7,
      fill: "#4a5a56",
    }),
    ...(statusNote
      ? [
          text(4.8, 42.8, statusNote, {
            family: FONT.mono,
            size: 1.55,
            fill: "#4a5a56",
          }),
        ]
      : []),
    ...(rxNumber
      ? [
          quietZone({ x: 58, y: 36.6, width: 33.2, height: 8.6 }, "#ffffff"),
          code128(rxNumber, {
            x: 59.5,
            y: 37.3,
            width: 30.2,
            height: 7.2,
            color: "#18211f",
          }),
        ]
      : []),
    el("rect", {
      x: 0,
      y: 47.4,
      width: MEDICATION_LABEL.width,
      height: 6.6,
      fill: "#f2df9b",
    }),
    text(
      MEDICATION_LABEL.width / 2,
      51.6,
      "TAKE AS DIRECTED · KEEP OUT OF REACH OF CHILDREN · STORE AT ROOM TEMP",
      {
        family: FONT.sans,
        size: 1.55,
        weight: 700,
        fill: "#4a3806",
        anchor: "middle",
        letterSpacing: 0.14,
      },
    ),
  ].join("");
}

/** Deterministic pharmacy prescription label face (no specimen marks). */
export function medicationLabelCard(fields: MedicationLabelFields): CardArt {
  const pharmacy = fields.pharmacy ?? "";
  const rxNumber = fields.prescriptionNumber ?? "";
  const medHeadline = upper(
    [fields.medicationName, fields.strength, fields.dosageForm]
      .filter(Boolean)
      .join(" "),
  );
  const rawDirections = fields.directions ?? "";
  let directionsLines = wrapLines(rawDirections, 48);
  let dirFontSize = 2.05;
  let dirLineHeight = 3.5;
  if (directionsLines.length > 3) {
    directionsLines = wrapLines(rawDirections, 60);
    dirFontSize = 1.65;
    dirLineHeight = 2.8;
  }
  const contactLine = [fields.pharmacyAddress, fields.pharmacyPhone]
    .filter(Boolean)
    .join(" · ");
  const filledDate = fields.filledDate ?? fields.startDate ?? "";
  const statusNote = fields.refillsRemaining
    ? `REFILLS: ${upper(fields.refillsRemaining)}`
    : fields.endDate
      ? `COURSE THROUGH ${fields.endDate}`
      : "";
  return {
    defs: "",
    body: [
      labelHeader(pharmacy, rxNumber, contactLine),
      text(4.8, 16, upper(fields.patientName ?? ""), {
        family: FONT.sans,
        size: fitSize(upper(fields.patientName ?? ""), 52, 2.8, 0.54),
        weight: 700,
        fill: "#18211f",
      }),
      ...(filledDate
        ? [
            text(MEDICATION_LABEL.width - 4.8, 16, `FILLED ${filledDate}`, {
              family: FONT.mono,
              size: 1.75,
              fill: "#4a5a56",
              anchor: "end",
            }),
          ]
        : []),
      el("line", {
        x1: 4.8,
        y1: 18.2,
        x2: MEDICATION_LABEL.width - 4.8,
        y2: 18.2,
        stroke: "#c9d4d0",
        "stroke-width": 0.3,
      }),
      text(4.8, 22.8, medHeadline, {
        family: FONT.sans,
        size: fitSize(medHeadline, 86, 3.1, 0.56),
        weight: 700,
        fill: "#133531",
      }),
      ...directionsLines.map((line, index) =>
        text(4.8, 27.6 + index * dirLineHeight, line, {
          family: FONT.sans,
          size: dirFontSize,
          weight: 500,
          fill: "#1e2725",
        }),
      ),
      labelFooter(fields.prescriber ?? "", statusNote, rxNumber),
    ].join(""),
  };
}

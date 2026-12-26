import { code128, quietZone } from "./barcode";
import { CARD, type CardArt, laminateGradient } from "./card";
import { FONT } from "./fonts";
import { el, fitSize, text, upper } from "./svg";

export interface InsuranceCardFields {
  readonly policyType?: string;
  readonly insurer?: string;
  readonly insurerAddress?: string;
  readonly planName?: string;
  readonly policyNumber?: string;
  readonly memberId?: string;
  readonly groupNumber?: string;
  readonly rxBin?: string;
  readonly rxPcn?: string;
  readonly rxGroup?: string;
  readonly policyholder?: string;
  readonly insured?: string;
  readonly effectiveDate?: string;
  readonly expirationDate?: string;
  readonly agentName?: string;
  readonly agentPhone?: string;
}

interface CardTheme {
  readonly header: string;
  readonly accent: string;
  readonly tint: string;
  readonly ink: string;
  readonly muted: string;
}

function themeFor(fields: InsuranceCardFields): CardTheme {
  if (fields.policyType === "auto") {
    return {
      header: "#1e3a2f",
      accent: "#b58534",
      tint: "#eef3ef",
      ink: "#1b2420",
      muted: "#51615a",
    };
  }
  if (fields.policyType === "dental") {
    return {
      header: "#234a6e",
      accent: "#4f8bb8",
      tint: "#eef4f8",
      ink: "#1a2430",
      muted: "#536475",
    };
  }
  return {
    header: "#194d54",
    accent: "#3d858c",
    tint: "#eef5f5",
    ink: "#182426",
    muted: "#4f6266",
  };
}

function cardTitle(policyType: string | undefined): string {
  switch (policyType) {
    case "auto":
      return "AUTO INSURANCE IDENTIFICATION CARD";
    case "dental":
      return "DENTAL BENEFIT IDENTIFICATION CARD";
    case "vision":
      return "VISION BENEFIT IDENTIFICATION CARD";
    default:
      return "HEALTH PLAN IDENTIFICATION CARD";
  }
}

function kv(
  x: number,
  y: number,
  label: string,
  value: string,
  theme: CardTheme,
  maxWidth: number,
  mono = false,
): string {
  const family = mono ? FONT.mono : FONT.sans;
  const em = mono ? 0.6 : 0.52;
  const size = fitSize(value, maxWidth, 2.35, em);
  return (
    text(x, y, label, {
      family: FONT.sans,
      size: 1.3,
      weight: 600,
      fill: theme.muted,
      letterSpacing: 0.12,
    }) +
    text(x, y + 3.1, value, {
      family,
      size,
      weight: 600,
      fill: theme.ink,
    })
  );
}

function healthOrDentalHighlight(
  fields: InsuranceCardFields,
  theme: CardTheme,
): string {
  const box = el("rect", {
    x: 4.6,
    y: 34.4,
    width: CARD.width - 9.2,
    height: 11.2,
    rx: 1.4,
    fill: theme.tint,
    stroke: theme.accent,
    "stroke-opacity": 0.35,
    "stroke-width": 0.25,
  });
  if (fields.rxBin || fields.rxPcn || fields.rxGroup) {
    return [
      box,
      kv(7, 37.8, "RX BIN", fields.rxBin ?? "", theme, 20, true),
      kv(31, 37.8, "RX PCN", fields.rxPcn ?? "", theme, 22, true),
      kv(56, 37.8, "RX GROUP", fields.rxGroup ?? "", theme, 22, true),
    ].join("");
  }
  if (fields.insured) {
    return box + kv(7, 37.8, "COVERED MEMBERS", fields.insured, theme, 72);
  }
  return "";
}

function healthOrDentalFront(
  fields: InsuranceCardFields,
  theme: CardTheme,
): string {
  const insurer = fields.insurer ?? "Cascadia Sound";
  const planName = fields.planName ?? "Member Plan";
  return [
    el("rect", {
      width: CARD.width,
      height: CARD.height,
      rx: CARD.radius,
      fill: "#fafbfa",
    }),
    el("rect", { width: CARD.width, height: 13.5, fill: theme.header }),
    el("rect", { y: 13.5, width: CARD.width, height: 1.1, fill: theme.accent }),
    text(5.2, 6.2, upper(insurer), {
      family: FONT.sans,
      size: 3.4,
      weight: 700,
      fill: "#ffffff",
      letterSpacing: 0.2,
    }),
    text(5.2, 10.7, cardTitle(fields.policyType), {
      family: FONT.sans,
      size: 1.55,
      weight: 500,
      fill: "#d7e8e8",
      letterSpacing: 0.25,
    }),
    text(CARD.width - 5.2, 6.4, planName, {
      family: FONT.sans,
      size: fitSize(planName, 30, 2.2, 0.52),
      weight: 600,
      fill: "#ffffff",
      anchor: "end",
    }),
    kv(5.2, 19.2, "SUBSCRIBER", fields.policyholder ?? "", theme, 46),
    kv(54, 19.2, "EFFECTIVE", fields.effectiveDate ?? "", theme, 26, true),
    kv(5.2, 27.6, "MEMBER ID", fields.memberId ?? "", theme, 34, true),
    kv(43, 27.6, "GROUP NO.", fields.groupNumber ?? "", theme, 22, true),
    kv(67, 27.6, "EXPIRES", fields.expirationDate ?? "", theme, 15, true),
    healthOrDentalHighlight(fields, theme),
    text(5.2, 50.4, `POLICY ${fields.policyNumber ?? ""}`, {
      family: FONT.mono,
      size: 1.55,
      fill: theme.muted,
    }),
    text(CARD.width - 5.2, 50.4, "CASCADIA NETWORK", {
      family: FONT.sans,
      size: 1.45,
      weight: 600,
      fill: theme.header,
      anchor: "end",
      letterSpacing: 0.2,
    }),
  ].join("");
}

function autoFront(fields: InsuranceCardFields, theme: CardTheme): string {
  const insurer = fields.insurer ?? "Cedar Hollow Mutual";
  const planName = fields.planName ?? "Auto Policy";
  return [
    el("rect", {
      width: CARD.width,
      height: CARD.height,
      rx: CARD.radius,
      fill: "#fafbfa",
    }),
    el("rect", { width: CARD.width, height: 13.5, fill: theme.header }),
    el("rect", { y: 13.5, width: CARD.width, height: 1.1, fill: theme.accent }),
    text(5.2, 6.2, upper(insurer), {
      family: FONT.sans,
      size: 3.3,
      weight: 700,
      fill: "#ffffff",
      letterSpacing: 0.2,
    }),
    text(5.2, 10.7, cardTitle("auto"), {
      family: FONT.sans,
      size: 1.5,
      weight: 500,
      fill: "#dce8df",
      letterSpacing: 0.25,
    }),
    text(CARD.width - 5.2, 6.4, "STATE OF CASCADIA", {
      family: FONT.sans,
      size: 1.65,
      weight: 600,
      fill: "#e9d4a6",
      anchor: "end",
      letterSpacing: 0.2,
    }),
    kv(5.2, 19.2, "POLICY NUMBER", fields.policyNumber ?? "", theme, 42, true),
    kv(49, 19.2, "EFFECTIVE", fields.effectiveDate ?? "", theme, 16, true),
    kv(67, 19.2, "EXPIRES", fields.expirationDate ?? "", theme, 15, true),
    kv(5.2, 27.6, "NAMED INSURED", fields.policyholder ?? "", theme, 46),
    kv(53, 27.6, "COVERAGE PLAN", planName, theme, 28),
    el("rect", {
      x: 4.6,
      y: 34.4,
      width: CARD.width - 9.2,
      height: 11.4,
      rx: 1.4,
      fill: theme.tint,
      stroke: theme.accent,
      "stroke-opacity": 0.4,
      "stroke-width": 0.25,
    }),
    kv(7, 37.8, "INSURED VEHICLE", fields.insured ?? "", theme, 72, true),
    text(5.2, 50.4, "KEEP THIS CARD IN VEHICLE", {
      family: FONT.sans,
      size: 1.45,
      weight: 600,
      fill: theme.muted,
      letterSpacing: 0.18,
    }),
    text(CARD.width - 5.2, 50.4, fields.agentPhone ?? "", {
      family: FONT.mono,
      size: 1.65,
      fill: theme.header,
      anchor: "end",
    }),
  ].join("");
}

export function insuranceCardFront(fields: InsuranceCardFields): CardArt {
  const theme = themeFor(fields);
  const body =
    fields.policyType === "auto"
      ? autoFront(fields, theme)
      : healthOrDentalFront(fields, theme);
  return {
    defs: laminateGradient("ins-laminate"),
    body:
      body +
      el("rect", {
        width: CARD.width,
        height: CARD.height,
        rx: CARD.radius,
        fill: "url(#ins-laminate)",
      }),
  };
}

function insuranceBackFooter(
  fields: InsuranceCardFields,
  theme: CardTheme,
  insurer: string,
): string {
  const barcodePayload = fields.memberId ?? fields.policyNumber ?? "";
  return [
    el("line", {
      x1: 5.2,
      y1: 35.4,
      x2: CARD.width - 5.2,
      y2: 35.4,
      stroke: theme.accent,
      "stroke-opacity": 0.35,
      "stroke-width": 0.25,
    }),
    ...(barcodePayload
      ? [
          quietZone({ x: 5.2, y: 37.6, width: 44, height: 10.6 }, "#ffffff"),
          code128(barcodePayload, {
            x: 7,
            y: 38.6,
            width: 40.4,
            height: 8.4,
            color: theme.ink,
          }),
        ]
      : []),
    text(52, 41.2, upper(insurer), {
      family: FONT.sans,
      size: 1.75,
      weight: 700,
      fill: theme.header,
    }),
    ...(fields.insurerAddress
      ? [
          text(52, 44.5, fields.insurerAddress, {
            family: FONT.sans,
            size: fitSize(fields.insurerAddress, 29, 1.5, 0.52),
            fill: theme.muted,
          }),
        ]
      : []),
    ...(fields.policyNumber
      ? [
          text(52, 47.6, `Policy ${fields.policyNumber}`, {
            family: FONT.mono,
            size: 1.5,
            fill: theme.muted,
          }),
        ]
      : []),
  ].join("");
}

function insuranceBackHelpLines(policyType: string | undefined): string[] {
  switch (policyType) {
    case "auto":
      return [
        "1. Ensure everyone is safe and contact local authorities if needed.",
        "2. Exchange names, policy numbers, and vehicle plate details.",
        "3. Report claims within 24 hours via phone or member portal.",
      ];
    case "dental":
      return [
        "Present this card at participating dental offices before treatment.",
        "Providers: submit electronic ADA claims with Member ID and Group No.",
        "Preventive exams and cleanings are covered in-network per plan terms.",
      ];
    case "vision":
      return [
        "Present this card at participating eye care and optical providers.",
        "Providers: verify exam, lens, and frame allowances using Member ID.",
        "Annual routine vision exams are covered in-network per plan terms.",
      ];
    default:
      return [
        "Present this card at clinic, hospital, or pharmacy visits.",
        "Providers: submit electronic claims with the Member ID and Group No.",
        "Emergency care is covered in-network nationwide; call within 48 hours.",
      ];
  }
}

export function insuranceCardBack(fields: InsuranceCardFields): CardArt {
  const theme = themeFor(fields);
  const insurer = fields.insurer ?? "";
  const helpLines = insuranceBackHelpLines(fields.policyType);
  const heading =
    fields.policyType === "auto"
      ? "IN CASE OF ACCIDENT OR ROADSIDE NEED"
      : "MEMBER SERVICES & CLAIMS";

  return {
    defs: "",
    body: [
      el("rect", {
        width: CARD.width,
        height: CARD.height,
        rx: CARD.radius,
        fill: "#f7f8f7",
      }),
      el("rect", { width: CARD.width, height: 8.5, fill: theme.header }),
      text(5.2, 5.5, heading, {
        family: FONT.sans,
        size: 1.75,
        weight: 600,
        fill: "#ffffff",
        letterSpacing: 0.25,
      }),
      kv(
        5.2,
        12.4,
        "AGENT / REPRESENTATIVE",
        fields.agentName ?? `${insurer} Member Services`.trim(),
        theme,
        44,
      ),
      ...(fields.agentPhone
        ? [
            kv(
              52,
              12.4,
              "24/7 CLAIMS & SUPPORT",
              fields.agentPhone,
              theme,
              29,
              true,
            ),
          ]
        : []),
      ...helpLines.map((line, index) =>
        text(5.2, 22.8 + index * 3.8, line, {
          family: FONT.sans,
          size: 1.7,
          fill: theme.ink,
        }),
      ),
      insuranceBackFooter(fields, theme, insurer),
    ].join(""),
  };
}

import { code128, quietZone } from "./barcode";
import { CARD, type CardArt, laminateGradient } from "./card";
import { FONT } from "./fonts";
import { el, fitSize, text, upper } from "./svg";

export interface LicenseCardFields {
  readonly licenseType?: string;
  readonly holderName?: string;
  readonly jurisdiction?: string;
  readonly issuer?: string;
  readonly issuerAddress?: string;
  readonly issuerPhone?: string;
  readonly licenseNumber?: string;
  readonly customerId?: string;
  readonly residency?: string;
  readonly privileges?: string;
  readonly restrictions?: string;
  readonly issueDate?: string;
  readonly expirationDate?: string;
}

const LICENSE_TITLES: Readonly<Record<string, string>> = {
  boating: "BOATER EDUCATION & OPERATING LICENSE",
  concealed_carry: "CONCEALED CARRY PERMIT",
  firearm: "FIREARM LICENSE",
  fishing: "RECREATIONAL FISHING LICENSE",
  hunter_education: "HUNTER EDUCATION CERTIFICATE",
  hunting: "HUNTING LICENSE",
  hunting_fishing: "COMBINATION HUNTING & FISHING LICENSE",
  trapping: "TRAPPING LICENSE",
};

interface LicensePalette {
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly surface: string;
  readonly ink: string;
  readonly muted: string;
}

function paletteFor(licenseType: string | undefined): LicensePalette {
  if (licenseType === "boating") {
    return {
      primary: "#1a3c54",
      secondary: "#2f6482",
      accent: "#c59843",
      surface: "#f0f5f8",
      ink: "#16242f",
      muted: "#4d6474",
    };
  }
  return {
    primary: "#1e4a3b",
    secondary: "#386e58",
    accent: "#b8862b",
    surface: "#f0f5f1",
    ink: "#192620",
    muted: "#4d6157",
  };
}

function field(
  x: number,
  y: number,
  label: string,
  value: string,
  palette: LicensePalette,
  maxWidth: number,
  mono = false,
): string {
  const family = mono ? FONT.mono : FONT.sans;
  const em = mono ? 0.6 : 0.52;
  return (
    text(x, y, label, {
      family: FONT.sans,
      size: 1.25,
      weight: 600,
      fill: palette.muted,
      letterSpacing: 0.14,
    }) +
    text(x, y + 3.05, value, {
      family,
      size: fitSize(value, maxWidth, 2.35, em),
      weight: 600,
      fill: palette.ink,
    })
  );
}

function licenseFrontHeader(
  fields: LicenseCardFields,
  palette: LicensePalette,
): string {
  const stateLabel = upper(fields.jurisdiction ?? "Cascadia");
  const issuer = fields.issuer ?? "State Licensing Authority";
  const heading =
    LICENSE_TITLES[fields.licenseType ?? ""] ?? "OFFICIAL LICENSE & PERMIT";
  return [
    el("rect", {
      width: CARD.width,
      height: CARD.height,
      rx: CARD.radius,
      fill: "#fafbf9",
    }),
    el("rect", { width: CARD.width, height: 14.5, fill: palette.primary }),
    el("rect", {
      y: 14.5,
      width: CARD.width,
      height: 1.2,
      fill: palette.accent,
    }),
    text(5.2, 5.6, `STATE OF ${stateLabel}`, {
      family: FONT.serif,
      size: 2.3,
      weight: 600,
      fill: "#e8d8b0",
      letterSpacing: 0.35,
    }),
    text(5.2, 9.4, issuer, {
      family: FONT.sans,
      size: fitSize(issuer, 74, 2.35, 0.52),
      weight: 700,
      fill: "#ffffff",
    }),
    text(5.2, 12.8, heading, {
      family: FONT.sans,
      size: 1.5,
      weight: 500,
      fill: "#d4e6df",
      letterSpacing: 0.22,
    }),
  ].join("");
}

function licensePrivilegeBox(
  fields: LicenseCardFields,
  palette: LicensePalette,
): string {
  const residency = fields.residency ? upper(fields.residency) : "";
  const [label, value] = fields.privileges
    ? [
        residency ? `PRIVILEGES (${residency})` : "PRIVILEGES & STAMPS",
        fields.privileges,
      ]
    : fields.restrictions
      ? ["CLASS OR RESTRICTIONS", fields.restrictions]
      : fields.licenseType === "boating"
        ? ["ENDORSEMENT", "State Waters — Non-Commercial Vessel Operation"]
        : ["ENDORSEMENT", "Standard Privileges — See Conditions"];
  return (
    el("rect", {
      x: 4.6,
      y: 34.8,
      width: CARD.width - 9.2,
      height: 11.4,
      rx: 1.4,
      fill: palette.surface,
      stroke: palette.secondary,
      "stroke-opacity": 0.3,
      "stroke-width": 0.25,
    }) + field(7, 38.2, label, value, palette, 72)
  );
}

export function licenseCardFront(fields: LicenseCardFields): CardArt {
  const palette = paletteFor(fields.licenseType);
  const stateLabel = upper(fields.jurisdiction ?? "Cascadia");
  return {
    defs: laminateGradient("lic-laminate"),
    body: [
      licenseFrontHeader(fields, palette),
      field(5.2, 19.6, "LICENSE HOLDER", fields.holderName ?? "", palette, 46),
      field(
        54,
        19.6,
        "LICENSE NUMBER",
        fields.licenseNumber ?? "",
        palette,
        27,
        true,
      ),
      field(5.2, 27.8, "ISSUED", fields.issueDate ?? "", palette, 20, true),
      field(
        28,
        27.8,
        "EXPIRES",
        fields.expirationDate ?? "",
        palette,
        20,
        true,
      ),
      fields.customerId
        ? field(54, 27.8, "CUSTOMER ID", fields.customerId, palette, 27, true)
        : field(
            54,
            27.8,
            "JURISDICTION",
            fields.jurisdiction ?? "",
            palette,
            27,
          ),
      licensePrivilegeBox(fields, palette),
      text(5.2, 50.6, "CARRY WHILE EXERCISING PRIVILEGES", {
        family: FONT.sans,
        size: 1.4,
        weight: 600,
        fill: palette.muted,
        letterSpacing: 0.16,
      }),
      text(CARD.width - 5.2, 50.6, `${stateLabel} OFFICIAL RECORD`, {
        family: FONT.sans,
        size: 1.4,
        weight: 600,
        fill: palette.primary,
        anchor: "end",
        letterSpacing: 0.18,
      }),
      el("rect", {
        width: CARD.width,
        height: CARD.height,
        rx: CARD.radius,
        fill: "url(#lic-laminate)",
      }),
    ].join(""),
  };
}

function licenseBackIssuerBlock(
  fields: LicenseCardFields,
  palette: LicensePalette,
  issuer: string,
): string {
  const addressLine =
    fields.issuerAddress ?? `State of ${fields.jurisdiction ?? "Cascadia"}`;
  return [
    text(54, 33.4, issuer, {
      family: FONT.sans,
      size: fitSize(issuer, 27, 1.75, 0.52),
      weight: 700,
      fill: palette.primary,
    }),
    text(54, 37, addressLine, {
      family: FONT.sans,
      size: fitSize(addressLine, 27, 1.5, 0.52),
      fill: palette.muted,
    }),
    ...(fields.issuerPhone
      ? [
          text(54, 40.4, fields.issuerPhone, {
            family: FONT.mono,
            size: 1.55,
            fill: palette.muted,
          }),
        ]
      : []),
    text(54, 46.2, `EXP ${fields.expirationDate ?? ""}`, {
      family: FONT.mono,
      size: 1.65,
      weight: 600,
      fill: palette.ink,
    }),
  ].join("");
}

export function licenseCardBack(fields: LicenseCardFields): CardArt {
  const palette = paletteFor(fields.licenseType);
  const issuer = fields.issuer ?? "State Licensing Authority";
  const number = fields.licenseNumber ?? "";
  const rules =
    fields.licenseType === "boating"
      ? [
          "Valid for operation of motorized watercraft on Cascadia waters.",
          "Must be presented upon request to any marine patrol officer.",
          "Not transferable. Report lost cards to Cascadia Parks & Marine.",
        ]
      : [
          "Must be carried in paper or digital form while harvesting.",
          "Observe seasonal catch limits and posted watershed closures.",
          "Not transferable. Verify stamps at wildlife.cascadia.example.",
        ];

  return {
    defs: "",
    body: [
      el("rect", {
        width: CARD.width,
        height: CARD.height,
        rx: CARD.radius,
        fill: "#f7f8f6",
      }),
      el("rect", { width: CARD.width, height: 8.2, fill: palette.primary }),
      text(5.2, 5.4, "CONDITIONS & VERIFICATION", {
        family: FONT.sans,
        size: 1.7,
        weight: 600,
        fill: "#ffffff",
        letterSpacing: 0.24,
      }),
      ...rules.map((line, index) =>
        text(5.2, 13.6 + index * 4.1, line, {
          family: FONT.sans,
          size: 1.7,
          fill: palette.ink,
        }),
      ),
      el("line", {
        x1: 5.2,
        y1: 27.6,
        x2: CARD.width - 5.2,
        y2: 27.6,
        stroke: palette.secondary,
        "stroke-opacity": 0.35,
        "stroke-width": 0.25,
      }),
      ...(number
        ? [
            quietZone({ x: 5.2, y: 30.2, width: 46, height: 11.4 }, "#ffffff"),
            code128(number, {
              x: 7,
              y: 31.3,
              width: 42.4,
              height: 9.2,
              color: palette.ink,
            }),
            text(5.2, 46.2, `ID: ${number}`, {
              family: FONT.mono,
              size: 1.65,
              fill: palette.muted,
            }),
          ]
        : []),
      licenseBackIssuerBlock(fields, palette, issuer),
    ].join(""),
  };
}

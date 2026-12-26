import { allRecords, mergedRecordFields } from "../canon/derive";
import type {
  InsuranceDeclarationsPdf,
  LicenseCertificatePdf,
  PharmacyPrescriptionPdf,
} from "../canon/pdfTypes";
import type { PersonalRecord, SharedRecord, World } from "../canon/types";
import { recordAttachmentFileName } from "../export/recordAttachments";
import { CARD, type CardArt } from "../render/card";
import {
  type InsuranceCardFields,
  insuranceCardBack,
  insuranceCardFront,
} from "../render/insuranceCard";
import {
  type LicenseCardFields,
  licenseCardBack,
  licenseCardFront,
} from "../render/licenseCard";
import {
  MEDICATION_LABEL,
  type MedicationLabelFields,
  medicationLabelCard,
} from "../render/medicationLabel";
import { rasterize, toJpeg } from "../render/raster";
import { type FrameSize, framedDocumentSvg } from "../render/scanFrame";
import { el } from "../render/svg";
import { CARD_WIDTH_PX, capture, JPEG_QUALITY } from "./documentCapture";

export interface RecordAttachmentFace {
  readonly name: string;
  readonly file: string;
  readonly size: FrameSize;
  readonly clipId: string;
  readonly seed: string;
  readonly art: CardArt;
}

function renderFramed(face: RecordAttachmentFace): Uint8Array {
  const { art, size, clipId, seed } = face;
  const svg = framedDocumentSvg(
    {
      defs:
        art.defs +
        el(
          "clipPath",
          { id: clipId },
          el("rect", {
            width: size.width,
            height: size.height,
            rx: size.radius,
          }),
        ),
      body: el("g", { "clip-path": `url(#${clipId})` }, art.body),
    },
    size,
    {
      clipId,
      margin: 5,
      ...capture(seed),
    },
  );
  return toJpeg(rasterize(svg, CARD_WIDTH_PX), JPEG_QUALITY);
}

function fieldsOf(
  record: PersonalRecord | SharedRecord,
): Readonly<Record<string, string>> {
  return "additions" in record ? mergedRecordFields(record) : record.fields;
}

function insurerAddressFor(
  world: World,
  record: PersonalRecord,
  insurer: string | undefined,
): string | undefined {
  const declarations = world.device.pdfs.filter(
    (pdf): pdf is InsuranceDeclarationsPdf =>
      pdf.kind === "insurance_declarations",
  );
  const direct = declarations.find((pdf) => pdf.recordId === record.id);
  if (direct) return direct.insurerAddress;
  if (!insurer) return undefined;
  const records = allRecords(world);
  const byInsurer = declarations.find((pdf) => {
    const owner = records.find((item) => item.id === pdf.recordId);
    if (!owner) return false;
    const { insurer: ownerInsurer } = fieldsOf(owner);
    return ownerInsurer === insurer;
  });
  return byInsurer?.insurerAddress;
}

function insuranceFieldsFor(
  world: World,
  record: PersonalRecord,
  fields: Readonly<Record<string, string>>,
): InsuranceCardFields {
  const { insurer } = fields;
  const insurerAddress = insurerAddressFor(world, record, insurer);
  return {
    ...fields,
    ...(insurerAddress ? { insurerAddress } : {}),
  };
}

function licenseFieldsFor(
  world: World,
  record: PersonalRecord,
  fields: Readonly<Record<string, string>>,
): LicenseCardFields {
  const cert = world.device.pdfs.find(
    (pdf): pdf is LicenseCertificatePdf =>
      pdf.kind === "license_certificate" && pdf.recordId === record.id,
  );
  return {
    ...fields,
    ...(cert
      ? { issuerAddress: cert.officeAddress, issuerPhone: cert.phone }
      : {}),
  };
}

function medicationFieldsFor(
  world: World,
  record: PersonalRecord,
  fields: Readonly<Record<string, string>>,
): MedicationLabelFields {
  const rx = world.device.pdfs.find(
    (pdf): pdf is PharmacyPrescriptionPdf =>
      pdf.kind === "pharmacy_prescription" && pdf.recordId === record.id,
  );
  return {
    ...fields,
    ...(rx
      ? {
          filledDate: rx.issuedAt.slice(0, 10),
          pharmacyAddress: rx.pharmacyAddress,
          pharmacyPhone: rx.phone,
          refillsRemaining: rx.refillsRemaining,
        }
      : {}),
  };
}

/** All SVG faces produced for record attachments (rendered to JPEGs and checked for markings). */
export function recordAttachmentFaces(
  world: World,
): readonly RecordAttachmentFace[] {
  const faces: RecordAttachmentFace[] = [];
  for (const record of allRecords(world)) {
    const { attachments } = record;
    if (!attachments) continue;
    const fields = fieldsOf(record);
    if (attachments.cards && record.kind === "insurance_policy") {
      const cardFields = insuranceFieldsFor(world, record, fields);
      faces.push(
        {
          name: `${record.id}:card-front`,
          file: recordAttachmentFileName(record.id, "card-front"),
          size: CARD,
          clipId: `ins-f-${record.id}`,
          seed: `${record.id}:card-front`,
          art: insuranceCardFront(cardFields),
        },
        {
          name: `${record.id}:card-back`,
          file: recordAttachmentFileName(record.id, "card-back"),
          size: CARD,
          clipId: `ins-b-${record.id}`,
          seed: `${record.id}:card-back`,
          art: insuranceCardBack(cardFields),
        },
      );
    }
    if (attachments.cards && record.kind === "license") {
      const cardFields = licenseFieldsFor(world, record, fields);
      faces.push(
        {
          name: `${record.id}:front`,
          file: recordAttachmentFileName(record.id, "front"),
          size: CARD,
          clipId: `lic-f-${record.id}`,
          seed: `${record.id}:front`,
          art: licenseCardFront(cardFields),
        },
        {
          name: `${record.id}:back`,
          file: recordAttachmentFileName(record.id, "back"),
          size: CARD,
          clipId: `lic-b-${record.id}`,
          seed: `${record.id}:back`,
          art: licenseCardBack(cardFields),
        },
      );
    }
    if (attachments.label && record.kind === "medication") {
      const labelFields = medicationFieldsFor(world, record, fields);
      faces.push({
        name: `${record.id}:label`,
        file: recordAttachmentFileName(record.id, "label"),
        size: MEDICATION_LABEL,
        clipId: `med-l-${record.id}`,
        seed: `${record.id}:label`,
        art: medicationLabelCard(labelFields),
      });
    }
  }
  return faces;
}

/** Render deterministic card and label JPEGs for all structured records. */
export function renderRecordAttachments(
  world: World,
): ReadonlyMap<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  for (const face of recordAttachmentFaces(world)) {
    files.set(face.file, renderFramed(face));
  }
  return files;
}

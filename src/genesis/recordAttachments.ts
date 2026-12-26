import { allFolders, mergedRecordFields } from "../canon/derive";
import type { PersonalRecord, SharedRecord, World } from "../canon/types";
import type { SeedAttachment } from "../export/seedTypes";
import { CARD, type CardArt } from "../render/card";
import { insuranceCardBack, insuranceCardFront } from "../render/insuranceCard";
import { licenseCardBack, licenseCardFront } from "../render/licenseCard";
import {
  MEDICATION_LABEL,
  medicationLabelCard,
} from "../render/medicationLabel";
import { rasterize, toJpeg } from "../render/raster";
import { type FrameSize, framedDocumentSvg } from "../render/scanFrame";
import { el } from "../render/svg";
import { CARD_WIDTH_PX, capture, JPEG_QUALITY } from "./documentCapture";

const PDF_SLOT_BY_KIND: Readonly<Record<string, string>> = {
  insurance_policy: "policy-documents",
  license: "license-documents",
  medication: "prescription",
};

function renderFramed(
  art: CardArt,
  size: FrameSize,
  clipId: string,
  seed: string,
): Uint8Array {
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

/** Deterministic `tearleads/` attachment descriptors for a structured record. */
export function recordSeedAttachments(
  record: PersonalRecord,
): readonly SeedAttachment[] {
  const { attachments } = record;
  if (!attachments) return [];
  const result: SeedAttachment[] = [];
  if (attachments.cards) {
    if (record.kind === "insurance_policy") {
      result.push(
        {
          file: `record-${record.id}-card-front.jpg`,
          mimeType: "image/jpeg",
          slot: "card-front",
        },
        {
          file: `record-${record.id}-card-back.jpg`,
          mimeType: "image/jpeg",
          slot: "card-back",
        },
      );
    } else if (record.kind === "license") {
      result.push(
        {
          file: `record-${record.id}-front.jpg`,
          mimeType: "image/jpeg",
          slot: "front",
        },
        {
          file: `record-${record.id}-back.jpg`,
          mimeType: "image/jpeg",
          slot: "back",
        },
      );
    }
  }
  if (attachments.label && record.kind === "medication") {
    result.push({
      file: `record-${record.id}-label.jpg`,
      mimeType: "image/jpeg",
      slot: "label",
    });
  }
  const pdfSlot = PDF_SLOT_BY_KIND[record.kind];
  if (pdfSlot && attachments.pdfs?.length) {
    for (const pdfId of attachments.pdfs) {
      result.push({
        file: `${pdfId}.pdf`,
        mimeType: "application/pdf",
        slot: pdfSlot,
      });
    }
  }
  return result;
}

/** All SVG faces produced for record attachments (used by markings tests). */
export function recordAttachmentFaces(
  world: World,
): readonly { readonly name: string; readonly art: CardArt }[] {
  const records: readonly (PersonalRecord | SharedRecord)[] = [
    ...(world.device.records ?? []),
    ...allFolders(world.device.tearleads.folders).flatMap(
      (folder) => folder.records ?? [],
    ),
  ];
  const faces: { readonly name: string; readonly art: CardArt }[] = [];
  for (const record of records) {
    const { attachments } = record;
    if (!attachments) continue;
    const fields =
      "additions" in record ? mergedRecordFields(record) : record.fields;
    if (attachments.cards && record.kind === "insurance_policy") {
      faces.push(
        {
          name: `${record.id}:card-front`,
          art: insuranceCardFront(fields),
        },
        {
          name: `${record.id}:card-back`,
          art: insuranceCardBack(fields),
        },
      );
    }
    if (attachments.cards && record.kind === "license") {
      faces.push(
        {
          name: `${record.id}:front`,
          art: licenseCardFront(fields),
        },
        {
          name: `${record.id}:back`,
          art: licenseCardBack(fields),
        },
      );
    }
    if (attachments.label && record.kind === "medication") {
      faces.push({
        name: `${record.id}:label`,
        art: medicationLabelCard(fields),
      });
    }
  }
  return faces;
}

/** Render deterministic card and label JPEGs for all structured records. */
export function renderRecordAttachments(
  world: World,
): ReadonlyMap<string, Uint8Array> {
  const records: readonly (PersonalRecord | SharedRecord)[] = [
    ...(world.device.records ?? []),
    ...allFolders(world.device.tearleads.folders).flatMap(
      (folder) => folder.records ?? [],
    ),
  ];
  const files = new Map<string, Uint8Array>();
  for (const record of records) {
    const { attachments } = record;
    if (!attachments) continue;
    const fields =
      "additions" in record ? mergedRecordFields(record) : record.fields;
    if (attachments.cards && record.kind === "insurance_policy") {
      files.set(
        `record-${record.id}-card-front.jpg`,
        renderFramed(
          insuranceCardFront(fields),
          CARD,
          `ins-f-${record.id}`,
          `${record.id}:card-front`,
        ),
      );
      files.set(
        `record-${record.id}-card-back.jpg`,
        renderFramed(
          insuranceCardBack(fields),
          CARD,
          `ins-b-${record.id}`,
          `${record.id}:card-back`,
        ),
      );
    }
    if (attachments.cards && record.kind === "license") {
      files.set(
        `record-${record.id}-front.jpg`,
        renderFramed(
          licenseCardFront(fields),
          CARD,
          `lic-f-${record.id}`,
          `${record.id}:front`,
        ),
      );
      files.set(
        `record-${record.id}-back.jpg`,
        renderFramed(
          licenseCardBack(fields),
          CARD,
          `lic-b-${record.id}`,
          `${record.id}:back`,
        ),
      );
    }
    if (attachments.label && record.kind === "medication") {
      files.set(
        `record-${record.id}-label.jpg`,
        renderFramed(
          medicationLabelCard(fields),
          MEDICATION_LABEL,
          `med-l-${record.id}`,
          `${record.id}:label`,
        ),
      );
    }
  }
  return files;
}

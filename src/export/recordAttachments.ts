import type { PersonalRecord } from "../canon/types";
import type { SeedAttachment } from "./seedTypes";

const PDF_SLOT_BY_KIND: Readonly<Record<string, string>> = {
  insurance_policy: "policy-documents",
  license: "license-documents",
  medication: "prescription",
};

/** Deterministic filename for a rendered record card or label JPEG. */
export function recordAttachmentFileName(
  recordId: string,
  slot: "card-front" | "card-back" | "front" | "back" | "label",
): string {
  return `record-${recordId}-${slot}.jpg`;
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
          file: recordAttachmentFileName(record.id, "card-front"),
          mimeType: "image/jpeg",
          slot: "card-front",
        },
        {
          file: recordAttachmentFileName(record.id, "card-back"),
          mimeType: "image/jpeg",
          slot: "card-back",
        },
      );
    } else if (record.kind === "license") {
      result.push(
        {
          file: recordAttachmentFileName(record.id, "front"),
          mimeType: "image/jpeg",
          slot: "front",
        },
        {
          file: recordAttachmentFileName(record.id, "back"),
          mimeType: "image/jpeg",
          slot: "back",
        },
      );
    }
  }
  if (attachments.label && record.kind === "medication") {
    result.push({
      file: recordAttachmentFileName(record.id, "label"),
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

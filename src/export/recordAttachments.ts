import type { PersonalRecord } from "../canon/types";
import type { SeedAttachment } from "./seedTypes";

const PDF_SLOT_BY_KIND: Readonly<Record<string, string>> = {
  insurance_policy: "policy-documents",
  license: "license-documents",
  medication: "prescription",
};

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

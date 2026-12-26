import { describe, expect, test } from "bun:test";
import { world } from "../../canon/world";
import { allRecords } from "../canon/derive";
import type { World } from "../canon/types";
import { recordSeedAttachments } from "../export/recordAttachments";
import { imageSize } from "../render/imageSize";
import {
  recordAttachmentFaces,
  renderRecordAttachments,
} from "./recordAttachments";

describe("record attachments", () => {
  test("produces deterministic SVG faces for all 12 canon card and label attachments", () => {
    const first = recordAttachmentFaces(world);
    const second = recordAttachmentFaces(world);
    expect(first).toHaveLength(12);
    expect(first).toEqual(second);

    const byName = new Map(first.map((face) => [face.name, face.art.body]));
    // Medication fill dates and pharmacy details match the linked Rx PDFs.
    expect(byName.get("rosa-lisinopril:label")).toContain(
      ">FILLED 2026-09-26<",
    );
    expect(byName.get("rosa-lisinopril:label")).toContain(
      "214 Cedar Market Plaza",
    );
    expect(byName.get("maya-cetirizine:label")).toContain(
      ">FILLED 2026-09-01<",
    );
    // License card backs source contact details from canon, not a hardcoded board phone.
    expect(byName.get("cascadia-fishing-license:back")).not.toContain(
      "555-0195",
    );
    expect(byName.get("carlos-boating-license:back")).toContain("555-0195");
    // Insurance card backs use policy-specific copy and canonical insurer addresses.
    expect(byName.get("vespera-ridgeway-auto-insurance:card-back")).toContain(
      "145 Cedar Hollow Square",
    );
    expect(byName.get("cascadia-sound-health-insurance:card-back")).toContain(
      "620 Bayfront Way",
    );
    expect(byName.get("cascadia-sound-dental-insurance:card-back")).toContain(
      "dental offices",
    );
    expect(
      byName.get("cascadia-sound-dental-insurance:card-back"),
    ).not.toContain("pharmacy visits");

    // Every image attachment declared by recordSeedAttachments has a rendered face.
    const faceFiles = new Set(first.map((face) => face.file));
    for (const record of allRecords(world)) {
      for (const att of recordSeedAttachments(record)) {
        if (att.mimeType === "image/jpeg") {
          expect(faceFiles.has(att.file)).toBe(true);
        }
      }
    }
  });

  test("rasterizes deterministic, valid JPEGs for insurance, license, and medication attachments", () => {
    const sampleIds = new Set([
      "cascadia-sound-health-insurance",
      "cascadia-fishing-license",
      "maya-cetirizine",
    ]);
    const subset: World = {
      ...world,
      device: {
        ...world.device,
        records: (world.device.records ?? []).filter((item) =>
          sampleIds.has(item.id),
        ),
        tearleads: { ...world.device.tearleads, folders: [] },
      },
    };
    const rendered = renderRecordAttachments(subset);
    expect(rendered.size).toBe(5);
    for (const bytes of rendered.values()) {
      const dims = imageSize(bytes);
      expect(dims.mimeType).toBe("image/jpeg");
      expect(dims.width).toBe(1600);
      expect(dims.height).toBeGreaterThan(800);
    }

    const singleLabelWorld: World = {
      ...subset,
      device: {
        ...subset.device,
        records: (subset.device.records ?? []).filter(
          (item) => item.id === "maya-cetirizine",
        ),
      },
    };
    const secondLabel = renderRecordAttachments(singleLabelWorld).get(
      "record-maya-cetirizine-label.jpg",
    );
    expect(secondLabel).toEqual(
      rendered.get("record-maya-cetirizine-label.jpg"),
    );
  }, 30_000);

  test("maps record attachment specs to Tearleads slot IDs", () => {
    const health = (world.device.records ?? []).find(
      (item) => item.id === "cascadia-sound-health-insurance",
    );
    const fishing = (world.device.records ?? []).find(
      (item) => item.id === "cascadia-fishing-license",
    );
    const cetirizine = (world.device.records ?? []).find(
      (item) => item.id === "maya-cetirizine",
    );
    if (!health || !fishing || !cetirizine) {
      throw new Error("Missing canonical records");
    }
    expect(recordSeedAttachments(health).map((item) => item.slot)).toEqual([
      "card-front",
      "card-back",
      "policy-documents",
    ]);
    expect(recordSeedAttachments(fishing).map((item) => item.slot)).toEqual([
      "front",
      "back",
    ]);
    expect(recordSeedAttachments(cetirizine).map((item) => item.slot)).toEqual([
      "label",
      "prescription",
    ]);
  });
});

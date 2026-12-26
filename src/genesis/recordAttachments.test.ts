import { describe, expect, test } from "bun:test";
import { world } from "../../canon/world";
import type { World } from "../canon/types";
import { imageSize } from "../render/imageSize";
import {
  recordAttachmentFaces,
  recordSeedAttachments,
  renderRecordAttachments,
} from "./recordAttachments";

describe("record attachments", () => {
  test("produces deterministic SVG faces for all 12 canon card and label attachments", () => {
    const first = recordAttachmentFaces(world);
    const second = recordAttachmentFaces(world);
    expect(first).toHaveLength(12);
    expect(first).toEqual(second);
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
    const first = renderRecordAttachments(subset);
    const second = renderRecordAttachments(subset);
    expect(first.size).toBe(5);
    for (const [fileName, bytes] of first) {
      expect(second.get(fileName)).toEqual(bytes);
      const dims = imageSize(bytes);
      expect(dims.mimeType).toBe("image/jpeg");
      expect(dims.width).toBe(1600);
      expect(dims.height).toBeGreaterThan(800);
    }
  });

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

import { describe, expect, test } from "bun:test";
import { imageSize } from "../render/imageSize";
import type { Portrait } from "../render/portrait";
import { rasterize } from "../render/raster";
import {
  ANTIGRAVITY_MAX_REFERENCE_IMAGES,
  buildReferenceSheets,
  partitionReferences,
  type ReferenceSubject,
  renderReferenceSheet,
} from "./referenceSheet";

function fixtureSubject(
  id: string,
  label: string,
  color: string,
): ReferenceSubject {
  const portrait: Portrait = {
    bytes: rasterize(
      `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"><rect width="400" height="600" fill="${color}"/></svg>`,
      400,
    ).png,
    face: { cx: 200, cy: 220, height: 200 },
    height: 600,
    mimeType: "image/png",
    source: "photo",
    width: 400,
  };
  return { id, label, portrait };
}

describe("partitionReferences", () => {
  test("splits five characters evenly across Antigravity's three-image cap", () => {
    expect(
      partitionReferences(
        ["carlos", "rosa", "maya", "daniel", "theo"],
        ANTIGRAVITY_MAX_REFERENCE_IMAGES,
      ),
    ).toEqual([["carlos", "rosa"], ["maya", "daniel"], ["theo"]]);
  });

  test("preserves one item per batch when count is within the cap", () => {
    expect(partitionReferences(["maya", "daniel"], 3)).toEqual([
      ["maya"],
      ["daniel"],
    ]);
  });

  test("packs all subjects into one sheet when maxBatches is 1", () => {
    expect(partitionReferences(["a", "b", "c", "d"], 1)).toEqual([
      ["a", "b", "c", "d"],
    ]);
  });

  test("rejects empty inputs and invalid batch limits", () => {
    expect(() => partitionReferences([], 3)).toThrow("at least one character");
    expect(() => partitionReferences(["a"], 0)).toThrow("positive integer");
    expect(() => partitionReferences(["a"], 1.5)).toThrow("positive integer");
  });
});

describe("buildReferenceSheets", () => {
  test("renders deterministic high-resolution PNG sheets sized to tile count", () => {
    const subjects = [
      fixtureSubject("carlos-reyes", "Carlos Reyes", "#6c8a72"),
      fixtureSubject("rosa-reyes", "Rosa Reyes", "#8f4d57"),
      fixtureSubject("maya-reyes", "Maya Reyes", "#4c6a8c"),
      fixtureSubject("daniel-okafor", "Daniel Okafor", "#4a4e54"),
      fixtureSubject("theo-reyes", "Theo Reyes", "#6a7355"),
    ];
    const sheets = buildReferenceSheets(subjects);
    expect(sheets).toHaveLength(3);
    expect(sheets.map((sheet) => sheet.subjects.map((s) => s.id))).toEqual([
      ["carlos-reyes", "rosa-reyes"],
      ["maya-reyes", "daniel-okafor"],
      ["theo-reyes"],
    ]);
    const [first, , third] = sheets;
    if (!first || !third) {
      throw new Error("Expected three sheets");
    }
    // 2 tiles: 24 + 512 + 24 + 512 + 24 = 1096; height: 24 + 768 + 64 + 24 = 880.
    expect(imageSize(first.png)).toEqual({
      height: 880,
      mimeType: "image/png",
      width: 1096,
    });
    // 1 tile: 24 + 512 + 24 = 560.
    expect(imageSize(third.png)).toEqual({
      height: 880,
      mimeType: "image/png",
      width: 560,
    });
    // Deterministic bytes across repeated renders.
    expect(renderReferenceSheet(subjects.slice(0, 2)).png).toEqual(first.png);
  });
});

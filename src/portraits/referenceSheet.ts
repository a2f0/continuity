import { FONT } from "../render/fonts";
import type { Portrait } from "../render/portrait";
import { rasterize } from "../render/raster";
import { dataUri, el, fitSize, text } from "../render/svg";

// Pack canonical portraits into labeled PNG reference contact sheets for image
// generators with small per-call reference-image caps (Antigravity's built-in
// `generate_image` caps `ImagePaths` at 3). Splitting N > 3 characters across
// at most 3 high-resolution labeled sheets lets a group photograph be generated
// in one single pass without iterative face-swapping.

export const ANTIGRAVITY_MAX_REFERENCE_IMAGES = 3;

const TILE_WIDTH = 512;
const TILE_HEIGHT = 768;
const LABEL_HEIGHT = 64;
const PAD = 24;
const GAP = 24;
const LABEL_FONT_SIZE = 34;

export interface ReferenceSubject {
  readonly id: string;
  readonly label: string;
  readonly portrait: Portrait;
}

export interface ReferenceSheet {
  readonly subjects: readonly ReferenceSubject[];
  readonly png: Uint8Array;
  readonly width: number;
  readonly height: number;
}

/**
 * Partition `items` evenly into at most `maxBatches` non-empty ordered slices.
 * Keeps faces as large as possible within an image tool's per-call input cap.
 */
export function partitionReferences<T>(
  items: readonly T[],
  maxBatches: number,
): readonly (readonly T[])[] {
  if (items.length === 0) {
    throw new Error("Reference sheet requires at least one character.");
  }
  if (!Number.isInteger(maxBatches) || maxBatches < 1) {
    throw new Error(`maxImages must be a positive integer; got ${maxBatches}.`);
  }
  const batchCount = Math.min(items.length, maxBatches);
  const base = Math.floor(items.length / batchCount);
  const extra = items.length % batchCount;
  const batches: (readonly T[])[] = [];
  let offset = 0;
  for (let index = 0; index < batchCount; index += 1) {
    const size = base + (index < extra ? 1 : 0);
    batches.push(items.slice(offset, offset + size));
    offset += size;
  }
  return batches;
}

/** Render one horizontal labeled contact sheet of portrait tiles. */
export function renderReferenceSheet(
  subjects: readonly ReferenceSubject[],
): ReferenceSheet {
  if (subjects.length === 0) {
    throw new Error("Reference sheet requires at least one character.");
  }
  const width =
    PAD * 2 + subjects.length * TILE_WIDTH + (subjects.length - 1) * GAP;
  const height = PAD * 2 + TILE_HEIGHT + LABEL_HEIGHT;
  const tiles = subjects.map((subject, index) => {
    const x = PAD + index * (TILE_WIDTH + GAP);
    const y = PAD;
    const labelY = y + TILE_HEIGHT + Math.round(LABEL_HEIGHT * 0.68);
    const fontSize = fitSize(
      subject.label,
      TILE_WIDTH - 24,
      LABEL_FONT_SIZE,
      0.52,
    );
    return [
      el("rect", {
        fill: "#ffffff",
        height: TILE_HEIGHT + LABEL_HEIGHT,
        stroke: "#d0d7de",
        "stroke-width": 2,
        width: TILE_WIDTH,
        x,
        y,
      }),
      el("image", {
        height: TILE_HEIGHT,
        href: dataUri(subject.portrait.mimeType, subject.portrait.bytes),
        preserveAspectRatio: "xMidYMid slice",
        width: TILE_WIDTH,
        x,
        y,
      }),
      text(x + TILE_WIDTH / 2, labelY, subject.label, {
        anchor: "middle",
        family: FONT.sans,
        fill: "#1f2328",
        size: fontSize,
        weight: 600,
      }),
    ].join("");
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${[
    el("rect", { fill: "#f2f4f7", height, width }),
    ...tiles,
  ].join("")}</svg>`;
  const raster = rasterize(svg, width);
  return {
    height: raster.height,
    png: raster.png,
    subjects,
    width: raster.width,
  };
}

/**
 * Pack `subjects` into at most `maxImages` labeled reference sheets so every
 * subject fits inside a single multi-reference image generation call.
 */
export function buildReferenceSheets(
  subjects: readonly ReferenceSubject[],
  maxImages = ANTIGRAVITY_MAX_REFERENCE_IMAGES,
): readonly ReferenceSheet[] {
  return partitionReferences(subjects, maxImages).map((batch) =>
    renderReferenceSheet(batch),
  );
}

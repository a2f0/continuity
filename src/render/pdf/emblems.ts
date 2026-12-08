import { seededRandom } from "../card";
import type { PdfPage, Rgb } from "./document";

// Crisp vector emblems, official seals, and deterministic procedural cursive
// signatures drawn directly with PDF graphics operators.

/** Stylized grove badge for Alder Grove Bank. */
export function drawAlderGroveEmblem(
  page: PdfPage,
  x: number,
  y: number,
  size: number,
  primary: Rgb,
  accent: Rgb,
  paper: Rgb,
): void {
  page.roundedRect(x, y, size, size, size * 0.22, { fill: primary });
  const cx = x + size * 0.5;
  const base = y + size * 0.78;
  const trees: readonly [number, number, number][] = [
    [cx - size * 0.2, size * 0.24, size * 0.42],
    [cx + size * 0.2, size * 0.24, size * 0.42],
    [cx, size * 0.34, size * 0.56],
  ];
  for (const [tx, width, height] of trees) {
    const color = tx === cx ? paper : accent;
    page.polyline(
      [
        [tx, base - height],
        [tx - width / 2, base - height * 0.22],
        [tx + width / 2, base - height * 0.22],
      ],
      { fill: color, close: true },
    );
    page.line(tx, base - height * 0.22, tx, base, color, size * 0.055);
  }
  page.line(
    x + size * 0.16,
    base + size * 0.04,
    x + size * 0.84,
    base + size * 0.04,
    accent,
    size * 0.045,
  );
}

/** Architectural gable-and-ridge mark for Cascadia Home Lending. */
export function drawCascadiaLendingEmblem(
  page: PdfPage,
  x: number,
  y: number,
  size: number,
  primary: Rgb,
  accent: Rgb,
  paper: Rgb,
): void {
  page.roundedRect(x, y, size, size, size * 0.2, { fill: primary });
  const cx = x + size * 0.5;
  page.polyline(
    [
      [x + size * 0.18, y + size * 0.52],
      [cx, y + size * 0.22],
      [x + size * 0.82, y + size * 0.52],
    ],
    { stroke: paper, lineWidth: size * 0.085 },
  );
  page.polyline(
    [
      [x + size * 0.28, y + size * 0.48],
      [x + size * 0.28, y + size * 0.78],
      [x + size * 0.72, y + size * 0.78],
      [x + size * 0.72, y + size * 0.48],
    ],
    { stroke: paper, lineWidth: size * 0.065 },
  );
  page.fillRect(
    cx - size * 0.09,
    y + size * 0.57,
    size * 0.18,
    size * 0.21,
    accent,
  );
}

function drawCountyClerkSealText(
  page: PdfPage,
  cx: number,
  cy: number,
  countyLabel: string,
  stateName: string,
  color: Rgb,
  topSubLabel: string,
  bottomSubLabel: string,
): void {
  page.textCenter(
    countyLabel.toUpperCase(),
    cx,
    cy - 14.5,
    "times-bold",
    5.8,
    color,
  );
  page.textCenter(
    topSubLabel.toUpperCase(),
    cx,
    cy - 8.8,
    "times-bold",
    4.6,
    color,
  );
  page.textCenter(
    stateName.toUpperCase(),
    cx,
    cy + 12.8,
    "times-bold",
    5.6,
    color,
  );
  page.textCenter(
    bottomSubLabel.toUpperCase(),
    cx,
    cy + 18.8,
    "times-bold",
    4.8,
    color,
  );
}

/** Formal double-ring official seal for a county clerk or state registry. */
export function drawCountyClerkSeal(
  page: PdfPage,
  cx: number,
  cy: number,
  radius: number,
  countyLabel: string,
  stateName: string,
  color: Rgb,
  tint: Rgb,
  topSubLabel = "COUNTY",
  bottomSubLabel = "CLERK",
): void {
  page.circle(cx, cy, radius, { fill: tint, stroke: color, lineWidth: 1.5 });
  page.circle(cx, cy, radius - 3.5, { stroke: color, lineWidth: 0.6 });
  page.circle(cx, cy, radius - 9.5, { stroke: color, lineWidth: 0.6 });

  for (let index = 0; index < 36; index += 1) {
    const angle = (index * Math.PI * 2) / 36;
    const r0 = radius - 3.5;
    const r1 = radius - 5.4;
    page.line(
      cx + Math.cos(angle) * r0,
      cy + Math.sin(angle) * r0,
      cx + Math.cos(angle) * r1,
      cy + Math.sin(angle) * r1,
      color,
      0.45,
    );
  }

  const star: [number, number][] = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const dist = i % 2 === 0 ? 5.6 : 2.1;
    star.push([cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist]);
  }
  page.polyline(star, { fill: color, close: true });
  drawCountyClerkSealText(
    page,
    cx,
    cy,
    countyLabel,
    stateName,
    color,
    topSubLabel,
    bottomSubLabel,
  );
}

const ASCENDERS = new Set(["b", "d", "f", "h", "k", "l", "t"]);
const DESCENDERS = new Set(["g", "j", "p", "q", "y"]);

function wordStroke(
  word: string,
  startU: number,
  spanU: number,
  sx: (u: number) => number,
  sy: (v: number) => number,
  rand: () => number,
): {
  readonly start: readonly [number, number];
  readonly segments: readonly (readonly [
    number,
    number,
    number,
    number,
    number,
    number,
  ])[];
} {
  const letters = [...word.replace(/[^A-Za-z]/gu, "")];
  const count = Math.max(2, Math.min(letters.length, 7));
  const step = spanU / count;
  const slant = 0.014 + rand() * 0.012;
  const baseV = 0.66 + (rand() - 0.5) * 0.06;
  const start: readonly [number, number] = [sx(startU), sy(baseV + 0.04)];
  const segments: [number, number, number, number, number, number][] = [];
  for (let i = 0; i < count; i += 1) {
    const ch = letters[i] ?? "a";
    const lower = ch.toLowerCase();
    const isCapital = i === 0 && ch === ch.toUpperCase();
    const peakV = isCapital
      ? 0.08 + rand() * 0.08
      : ASCENDERS.has(lower)
        ? 0.16 + rand() * 0.1
        : DESCENDERS.has(lower)
          ? 0.88 + rand() * 0.08
          : 0.38 + rand() * 0.14;
    const u0 = startU + i * step;
    const u1 = u0 + step;
    const midU = u0 + step * (0.42 + rand() * 0.16);
    segments.push([
      sx(u0 + step * 0.2 + slant),
      sy(peakV),
      sx(midU + slant),
      sy(peakV + (rand() - 0.5) * 0.12),
      sx(u1),
      sy(baseV + (rand() - 0.5) * 0.07),
    ]);
  }
  return { start, segments };
}

/**
 * Deterministic procedural cursive signature seeded from the signer's canon
 * signature text, with no hardcoded character IDs.
 */
export function drawHandwrittenSignature(
  page: PdfPage,
  x: number,
  y: number,
  width: number,
  height: number,
  signatureLabel: string,
  color: Rgb,
  underline = false,
): void {
  const rand = seededRandom(`pdf-signature:${signatureLabel}`);
  const words = signatureLabel
    .trim()
    .split(/\s+/u)
    .filter((part) => /[A-Za-z]/u.test(part))
    .slice(0, 3);
  if (words.length === 0) return;
  const sx = (u: number) => x + u * width;
  const sy = (v: number) => y + v * height;
  const gap = 0.06;
  const usable = 0.94 - gap * (words.length - 1);
  const totalLetters = words.reduce((sum, w) => sum + Math.min(w.length, 7), 0);
  let cursor = 0.02;
  for (const word of words) {
    const share = Math.min(word.length, 7) / Math.max(1, totalLetters);
    const span = usable * share;
    const { start, segments } = wordStroke(word, cursor, span, sx, sy, rand);
    page.curvePath(start, segments, color, 1.05);
    cursor += span + gap;
  }
  if (underline) {
    page.line(sx(0.04), sy(0.86), sx(0.76), sy(0.82), color, 0.7);
  }
}

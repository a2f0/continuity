import type { PdfPage, Rgb } from "./document";

// Crisp vector emblems, official seals, and handwritten signature paths drawn
// directly with PDF graphics operators so PDFs stay razor-sharp at any zoom.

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
  // Three stylized alder/evergreen canopies arranged in a balanced grove.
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
): void {
  page.textCenter(
    countyLabel.toUpperCase(),
    cx,
    cy - 14.5,
    "times-bold",
    5.8,
    color,
  );
  page.textCenter("COUNTY", cx, cy - 8.8, "times-bold", 4.6, color);
  page.textCenter(
    stateName.toUpperCase(),
    cx,
    cy + 12.8,
    "times-bold",
    5.6,
    color,
  );
  page.textCenter("CLERK", cx, cy + 18.8, "times-bold", 4.8, color);
}

/** Formal double-ring official seal for a county clerk and recorder. */
export function drawCountyClerkSeal(
  page: PdfPage,
  cx: number,
  cy: number,
  radius: number,
  countyLabel: string,
  stateName: string,
  color: Rgb,
  tint: Rgb,
): void {
  page.circle(cx, cy, radius, { fill: tint, stroke: color, lineWidth: 1.5 });
  page.circle(cx, cy, radius - 3.5, { stroke: color, lineWidth: 0.6 });
  page.circle(cx, cy, radius - 9.5, { stroke: color, lineWidth: 0.6 });

  // 36 subtle radial ticks between the outer rings.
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

  // Central four-point heraldic star inside the inner ring.
  const star: [number, number][] = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const dist = i % 2 === 0 ? 5.6 : 2.1;
    star.push([cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist]);
  }
  page.polyline(star, { fill: color, close: true });
  drawCountyClerkSealText(page, cx, cy, countyLabel, stateName, color);
}

function drawMayaSignature(
  page: PdfPage,
  sx: (u: number) => number,
  sy: (v: number) => number,
  color: Rgb,
): void {
  page.curvePath(
    [sx(0.02), sy(0.76)],
    [
      [sx(0.07), sy(0.04), sx(0.12), sy(0.06), sx(0.11), sy(0.68)],
      [sx(0.16), sy(0.12), sx(0.22), sy(0.14), sx(0.21), sy(0.66)],
      [sx(0.25), sy(0.45), sx(0.31), sy(0.44), sx(0.33), sy(0.64)],
      [sx(0.36), sy(0.95), sx(0.42), sy(0.98), sx(0.44), sy(0.56)],
      [sx(0.47), sy(0.38), sx(0.51), sy(0.42), sx(0.54), sy(0.64)],
    ],
    color,
    1.05,
  );
  page.curvePath(
    [sx(0.6), sy(0.72)],
    [
      [sx(0.63), sy(0.06), sx(0.75), sy(0.08), sx(0.71), sy(0.42)],
      [sx(0.67), sy(0.52), sx(0.76), sy(0.52), sx(0.79), sy(0.68)],
      [sx(0.83), sy(0.46), sx(0.87), sy(0.5), sx(0.9), sy(0.66)],
      [sx(0.92), sy(0.82), sx(0.96), sy(0.64), sx(0.99), sy(0.56)],
    ],
    color,
    1.05,
  );
}

function drawDanielSignature(
  page: PdfPage,
  sx: (u: number) => number,
  sy: (v: number) => number,
  color: Rgb,
): void {
  page.curvePath(
    [sx(0.08), sy(0.16)],
    [
      [sx(0.04), sy(0.74), sx(0.03), sy(0.8), sx(0.06), sy(0.74)],
      [sx(0.18), sy(0.7), sx(0.24), sy(0.22), sx(0.12), sy(0.16)],
    ],
    color,
    1.1,
  );
  page.curvePath(
    [sx(0.22), sy(0.66)],
    [
      [sx(0.27), sy(0.44), sx(0.32), sy(0.46), sx(0.35), sy(0.65)],
      [sx(0.39), sy(0.42), sx(0.44), sy(0.46), sx(0.47), sy(0.66)],
      [sx(0.51), sy(0.12), sx(0.56), sy(0.14), sx(0.54), sy(0.66)],
    ],
    color,
    1.05,
  );
  page.curvePath(
    [sx(0.63), sy(0.34)],
    [
      [sx(0.58), sy(0.72), sx(0.73), sy(0.74), sx(0.75), sy(0.4)],
      [sx(0.77), sy(0.2), sx(0.66), sy(0.22), sx(0.68), sy(0.58)],
      [sx(0.74), sy(0.66), sx(0.82), sy(0.42), sx(0.87), sy(0.62)],
      [sx(0.91), sy(0.48), sx(0.95), sy(0.48), sx(0.99), sy(0.56)],
    ],
    color,
    1.05,
  );
}

function drawClerkSignature(
  page: PdfPage,
  sx: (u: number) => number,
  sy: (v: number) => number,
  color: Rgb,
): void {
  page.curvePath(
    [sx(0.02), sy(0.76)],
    [
      [sx(0.08), sy(0.1), sx(0.13), sy(0.08), sx(0.17), sy(0.72)],
      [sx(0.19), sy(0.52), sx(0.26), sy(0.5), sx(0.3), sy(0.6)],
    ],
    color,
    1.05,
  );
  page.curvePath(
    [sx(0.35), sy(0.74)],
    [
      [sx(0.39), sy(0.08), sx(0.52), sy(0.1), sx(0.47), sy(0.42)],
      [sx(0.42), sy(0.56), sx(0.54), sy(0.46), sx(0.58), sy(0.64)],
      [sx(0.62), sy(0.44), sx(0.68), sy(0.46), sx(0.72), sy(0.64)],
      [sx(0.76), sy(0.16), sx(0.81), sy(0.18), sx(0.82), sy(0.64)],
      [sx(0.86), sy(0.48), sx(0.93), sy(0.48), sx(0.99), sy(0.58)],
    ],
    color,
    1.05,
  );
  page.line(sx(0.05), sy(0.86), sx(0.72), sy(0.82), color, 0.7);
}

/**
 * Smooth vector cursive strokes selected deterministically from the signer's
 * stable key (character ID or official name), never positional order.
 */
export function drawHandwrittenSignature(
  page: PdfPage,
  x: number,
  y: number,
  width: number,
  height: number,
  signerKey: string,
  color: Rgb,
): void {
  const sx = (u: number) => x + u * width;
  const sy = (v: number) => y + v * height;
  if (signerKey.startsWith("clerk:")) {
    drawClerkSignature(page, sx, sy, color);
    return;
  }
  if (signerKey === "maya-reyes") {
    drawMayaSignature(page, sx, sy, color);
    return;
  }
  if (signerKey === "daniel-okafor") {
    drawDanielSignature(page, sx, sy, color);
    return;
  }
  const hash = [...signerKey].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  if (hash % 3 === 0) drawMayaSignature(page, sx, sy, color);
  else if (hash % 3 === 1) drawDanielSignature(page, sx, sy, color);
  else drawClerkSignature(page, sx, sy, color);
}

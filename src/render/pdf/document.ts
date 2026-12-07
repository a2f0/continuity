import {
  encodeAsciiPdfString,
  encodePdfString,
  FONT_REF,
  measureText,
  PDF_FONT_DEFS,
  type PdfFont,
  wrapText,
} from "./fontMetrics";
import { formatPdfDate } from "./format";

// Deterministic pure-TypeScript PDF 1.4 builder. Coordinates on `PdfPage` use
// top-down US Letter points (612 x 792) and are converted to bottom-up PDF
// user space when emitted. PDFs use the PDF Standard 14 fonts (matching
// pdfjs-dist's bundled `standard_fonts`), never loading host system fonts at
// render time.

export const PAGE_WIDTH = 612;
export const PAGE_HEIGHT = 792;

export type Rgb = readonly [number, number, number];

export interface PdfDocumentInfo {
  readonly title: string;
  readonly author: string;
  readonly subject: string;
  readonly issuedAt: string;
}

export interface RenderedPdf {
  readonly bytes: Uint8Array;
  readonly pageCount: number;
}

function n(value: number): string {
  return Number(value.toFixed(3)).toString();
}

function rgbValues([r, g, b]: Rgb): string {
  return `${n(r)} ${n(g)} ${n(b)}`;
}

export function hexRgb(hex: string): Rgb {
  const clean = hex.startsWith("#") ? hex.slice(1) : hex;
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

export class PdfPage {
  private readonly ops: string[] = [];

  private py(y: number): number {
    return PAGE_HEIGHT - y;
  }

  fillRect(x: number, y: number, w: number, h: number, fill: Rgb): void {
    this.ops.push(
      `q ${rgbValues(fill)} rg ${n(x)} ${n(this.py(y + h))} ${n(w)} ${n(h)} re f Q`,
    );
  }

  strokeRect(
    x: number,
    y: number,
    w: number,
    h: number,
    stroke: Rgb,
    lineWidth = 0.75,
  ): void {
    this.ops.push(
      `q ${n(lineWidth)} w ${rgbValues(stroke)} RG ${n(x)} ${n(this.py(y + h))} ${n(w)} ${n(h)} re S Q`,
    );
  }

  roundedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    style: {
      readonly fill?: Rgb;
      readonly stroke?: Rgb;
      readonly lineWidth?: number;
    },
  ): void {
    const r = Math.min(radius, w / 2, h / 2);
    const k = r * 0.55228475;
    const x0 = x;
    const x1 = x + w;
    const yTop = this.py(y);
    const yBot = this.py(y + h);
    const path = [
      `${n(x0 + r)} ${n(yTop)} m`,
      `${n(x1 - r)} ${n(yTop)} l`,
      `${n(x1 - r + k)} ${n(yTop)} ${n(x1)} ${n(yTop - r + k)} ${n(x1)} ${n(yTop - r)} c`,
      `${n(x1)} ${n(yBot + r)} l`,
      `${n(x1)} ${n(yBot + r - k)} ${n(x1 - r + k)} ${n(yBot)} ${n(x1 - r)} ${n(yBot)} c`,
      `${n(x0 + r)} ${n(yBot)} l`,
      `${n(x0 + r - k)} ${n(yBot)} ${n(x0)} ${n(yBot + r - k)} ${n(x0)} ${n(yBot + r)} c`,
      `${n(x0)} ${n(yTop - r)} l`,
      `${n(x0)} ${n(yTop - r + k)} ${n(x0 + r - k)} ${n(yTop)} ${n(x0 + r)} ${n(yTop)} c`,
      "h",
    ].join(" ");
    const paint = style.fill && style.stroke ? "B" : style.fill ? "f" : "S";
    const prefix = [
      style.fill ? `${rgbValues(style.fill)} rg` : "",
      style.stroke
        ? `${n(style.lineWidth ?? 0.75)} w ${rgbValues(style.stroke)} RG`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    this.ops.push(`q ${prefix} ${path} ${paint} Q`);
  }

  line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    stroke: Rgb,
    lineWidth = 0.75,
    dash?: readonly [number, number],
  ): void {
    const dashOp = dash ? `[${n(dash[0])} ${n(dash[1])}] 0 d ` : "";
    this.ops.push(
      `q ${n(lineWidth)} w ${dashOp}${rgbValues(stroke)} RG ${n(x1)} ${n(this.py(y1))} m ${n(x2)} ${n(this.py(y2))} l S Q`,
    );
  }

  circle(
    cx: number,
    cy: number,
    r: number,
    style: {
      readonly fill?: Rgb;
      readonly stroke?: Rgb;
      readonly lineWidth?: number;
    },
  ): void {
    this.roundedRect(cx - r, cy - r, r * 2, r * 2, r, style);
  }

  polyline(
    points: readonly (readonly [number, number])[],
    style: {
      readonly fill?: Rgb;
      readonly stroke?: Rgb;
      readonly lineWidth?: number;
      readonly close?: boolean;
    },
  ): void {
    const [first, ...rest] = points;
    if (!first) return;
    const cmds = [
      `${n(first[0])} ${n(this.py(first[1]))} m`,
      ...rest.map(([px, py]) => `${n(px)} ${n(this.py(py))} l`),
      ...(style.close ? ["h"] : []),
    ].join(" ");
    const paint = style.fill && style.stroke ? "B" : style.fill ? "f" : "S";
    const prefix = [
      style.fill ? `${rgbValues(style.fill)} rg` : "",
      style.stroke
        ? `${n(style.lineWidth ?? 0.75)} w 1 J 1 j ${rgbValues(style.stroke)} RG`
        : "",
    ]
      .filter(Boolean)
      .join(" ");
    this.ops.push(`q ${prefix} ${cmds} ${paint} Q`);
  }

  curvePath(
    start: readonly [number, number],
    segments: readonly (readonly [
      number,
      number,
      number,
      number,
      number,
      number,
    ])[],
    stroke: Rgb,
    lineWidth = 1.1,
  ): void {
    const cmds = [
      `${n(start[0])} ${n(this.py(start[1]))} m`,
      ...segments.map(
        ([c1x, c1y, c2x, c2y, ex, ey]) =>
          `${n(c1x)} ${n(this.py(c1y))} ${n(c2x)} ${n(this.py(c2y))} ${n(ex)} ${n(this.py(ey))} c`,
      ),
    ].join(" ");
    this.ops.push(
      `q ${n(lineWidth)} w 1 J 1 j ${rgbValues(stroke)} RG ${cmds} S Q`,
    );
  }

  text(
    value: string,
    x: number,
    y: number,
    font: PdfFont,
    size: number,
    color: Rgb,
  ): void {
    this.ops.push(
      `BT /${FONT_REF[font]} ${n(size)} Tf ${rgbValues(color)} rg 1 0 0 1 ${n(x)} ${n(this.py(y))} Tm ${encodePdfString(value)} Tj ET`,
    );
  }

  textRight(
    value: string,
    rightX: number,
    y: number,
    font: PdfFont,
    size: number,
    color: Rgb,
  ): void {
    const width = measureText(value, font, size);
    this.text(value, rightX - width, y, font, size, color);
  }

  textCenter(
    value: string,
    centerX: number,
    y: number,
    font: PdfFont,
    size: number,
    color: Rgb,
  ): void {
    const width = measureText(value, font, size);
    this.text(value, centerX - width / 2, y, font, size, color);
  }

  paragraph(
    value: string,
    x: number,
    y: number,
    maxWidth: number,
    font: PdfFont,
    size: number,
    leading: number,
    color: Rgb,
  ): number {
    let cursor = y;
    for (const line of wrapText(value, font, size, maxWidth)) {
      if (line) {
        this.text(line, x, cursor, font, size, color);
      }
      cursor += leading;
    }
    return cursor;
  }

  stream(): string {
    return `${this.ops.join("\n")}\n`;
  }
}

export class PdfDocument {
  private readonly pages: PdfPage[] = [];

  addPage(): PdfPage {
    const page = new PdfPage();
    this.pages.push(page);
    return page;
  }

  encode(info: PdfDocumentInfo): RenderedPdf {
    const objects: string[] = [];
    // 1: Catalog, 2: Pages, 3: Info, 4..11: Standard 14 Fonts
    const fontStart = 4;
    const pageStart = fontStart + PDF_FONT_DEFS.length;
    const kids = this.pages.map((_, index) => `${pageStart + index * 2} 0 R`);
    const fontDict = PDF_FONT_DEFS.map(
      ({ ref }, index) => `/${ref} ${fontStart + index} 0 R`,
    ).join(" ");

    objects.push("<< /Type /Catalog /Pages 2 0 R >>");
    objects.push(
      `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${this.pages.length} >>`,
    );
    objects.push(
      [
        "<<",
        `/Title ${encodeAsciiPdfString(info.title)}`,
        `/Author ${encodeAsciiPdfString(info.author)}`,
        `/Subject ${encodeAsciiPdfString(info.subject)}`,
        "/Creator (Continuity)",
        `/CreationDate (${formatPdfDate(info.issuedAt)})`,
        ">>",
      ].join(" "),
    );
    for (const font of PDF_FONT_DEFS) {
      objects.push(
        `<< /Type /Font /Subtype /Type1 /BaseFont /${font.baseFont} /Encoding /WinAnsiEncoding >>`,
      );
    }
    for (const [index, page] of this.pages.entries()) {
      const contentObjId = pageStart + index * 2 + 1;
      const stream = page.stream();
      assertAscii(stream);
      objects.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << ${fontDict} >> >> /Contents ${contentObjId} 0 R >>`,
      );
      objects.push(
        `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
      );
    }
    return {
      bytes: serializePdfObjects(objects),
      pageCount: this.pages.length,
    };
  }
}

function assertAscii(source: string): void {
  for (let i = 0; i < source.length; i += 1) {
    if (source.charCodeAt(i) > 0x7e) {
      throw new Error(
        `Non-ASCII character in serialized PDF at index ${i}: U+${source.charCodeAt(i).toString(16).toUpperCase()}`,
      );
    }
  }
}

function serializePdfObjects(objects: readonly string[]): Uint8Array {
  let out = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const [index, body] of objects.entries()) {
    assertAscii(body);
    offsets.push(out.length);
    out += `${index + 1} 0 obj\n${body}\nendobj\n`;
  }
  const xrefOffset = out.length;
  out += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    out += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

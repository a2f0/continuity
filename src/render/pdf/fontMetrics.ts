// Standard PDF Type 1 font metrics (Adobe AFM widths in 1/1000 em) and
// WinAnsi string encoding. Using exact glyph widths gives deterministic
// right-alignment, centering, and word wrapping across Linux and macOS.

export type PdfFont =
  | "helvetica"
  | "helvetica-bold"
  | "helvetica-oblique"
  | "times"
  | "times-bold"
  | "times-italic"
  | "courier"
  | "courier-bold";

export const PDF_FONT_DEFS: readonly {
  readonly key: PdfFont;
  readonly ref: string;
  readonly baseFont: string;
}[] = [
  { key: "helvetica", ref: "F1", baseFont: "Helvetica" },
  { key: "helvetica-bold", ref: "F2", baseFont: "Helvetica-Bold" },
  { key: "helvetica-oblique", ref: "F3", baseFont: "Helvetica-Oblique" },
  { key: "times", ref: "F4", baseFont: "Times-Roman" },
  { key: "times-bold", ref: "F5", baseFont: "Times-Bold" },
  { key: "times-italic", ref: "F6", baseFont: "Times-Italic" },
  { key: "courier", ref: "F7", baseFont: "Courier" },
  { key: "courier-bold", ref: "F8", baseFont: "Courier-Bold" },
];

export const FONT_REF: Readonly<Record<PdfFont, string>> = Object.fromEntries(
  PDF_FONT_DEFS.map(({ key, ref }) => [key, ref]),
) as Record<PdfFont, string>;

// ASCII 32..126 widths from Adobe AFM files for Helvetica, Helvetica-Bold,
// Times-Roman, Times-Bold, and Times-Italic. Courier is fixed at 600.
const HELVETICA_WIDTHS: readonly number[] = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278,
  278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584,
  584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556,
  833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
  278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222,
  500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500,
  500, 334, 260, 334, 584,
];

const HELVETICA_BOLD_WIDTHS: readonly number[] = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278,
  278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584,
  584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611,
  833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333,
  278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278,
  556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556,
  500, 389, 280, 389, 584,
];

const TIMES_WIDTHS: readonly number[] = [
  250, 333, 408, 500, 500, 833, 778, 180, 333, 333, 500, 564, 250, 333, 250,
  278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 278, 278, 564, 564,
  564, 444, 921, 722, 667, 667, 722, 611, 556, 722, 722, 333, 389, 722, 611,
  889, 722, 722, 556, 722, 667, 556, 611, 722, 722, 944, 722, 722, 611, 333,
  278, 333, 469, 500, 333, 444, 500, 444, 500, 444, 333, 500, 500, 278, 278,
  500, 278, 778, 500, 500, 500, 500, 333, 389, 278, 500, 500, 722, 500, 500,
  444, 480, 200, 480, 541,
];

const TIMES_BOLD_WIDTHS: readonly number[] = [
  250, 333, 555, 500, 500, 1000, 833, 278, 333, 333, 500, 570, 250, 333, 250,
  278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 570, 570,
  570, 500, 930, 722, 667, 722, 722, 667, 611, 778, 778, 389, 500, 778, 667,
  944, 722, 778, 611, 778, 722, 556, 667, 722, 722, 1000, 722, 722, 667, 333,
  278, 333, 581, 500, 333, 500, 556, 444, 556, 444, 333, 500, 556, 278, 333,
  556, 278, 833, 556, 500, 556, 556, 444, 389, 333, 556, 500, 722, 500, 500,
  444, 394, 220, 394, 520,
];

const TIMES_ITALIC_WIDTHS: readonly number[] = [
  250, 333, 420, 500, 500, 833, 778, 214, 333, 333, 500, 675, 250, 333, 250,
  278, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 333, 333, 675, 675,
  675, 500, 920, 611, 611, 667, 722, 611, 611, 722, 722, 333, 444, 667, 556,
  833, 667, 722, 611, 722, 611, 500, 556, 722, 611, 833, 611, 556, 556, 389,
  278, 389, 422, 500, 333, 500, 500, 444, 500, 444, 278, 500, 500, 278, 278,
  444, 278, 722, 500, 500, 500, 500, 389, 389, 278, 500, 444, 667, 444, 444,
  389, 400, 275, 400, 541,
];

// WinAnsi byte values and approximate em widths for non-ASCII characters used
// in canon names and formal punctuation.
const WIN_ANSI_MAP: Readonly<Record<string, readonly [number, number]>> = {
  "\u2013": [0x96, 556], // en dash
  "\u2014": [0x97, 1000], // em dash
  "\u2018": [0x91, 222], // left single quote
  "\u2019": [0x92, 222], // right single quote
  "\u201c": [0x93, 333], // left double quote
  "\u201d": [0x94, 333], // right double quote
  "\u2022": [0x95, 350], // bullet
  "\u00a7": [0xa7, 556], // section sign
  "\u00a9": [0xa9, 737], // copyright
  "\u00e1": [0xe1, 556], // á
  "\u00e9": [0xe9, 556], // é
  "\u00ed": [0xed, 278], // í
  "\u00f1": [0xf1, 556], // ñ
  "\u00f3": [0xf3, 556], // ó
  "\u00fa": [0xfa, 556], // ú
};

function fontTable(font: PdfFont): readonly number[] | null {
  switch (font) {
    case "helvetica":
    case "helvetica-oblique":
      return HELVETICA_WIDTHS;
    case "helvetica-bold":
      return HELVETICA_BOLD_WIDTHS;
    case "times":
      return TIMES_WIDTHS;
    case "times-bold":
      return TIMES_BOLD_WIDTHS;
    case "times-italic":
      return TIMES_ITALIC_WIDTHS;
    case "courier":
    case "courier-bold":
      return null;
  }
}

function charWidthUnits(char: string, font: PdfFont): number {
  const table = fontTable(font);
  if (!table) return 600;
  const code = char.charCodeAt(0);
  if (code >= 32 && code <= 126) {
    return table[code - 32] ?? 556;
  }
  const winAnsi = WIN_ANSI_MAP[char];
  if (winAnsi) return winAnsi[1];
  return 556;
}

export function measureText(text: string, font: PdfFont, size: number): number {
  let units = 0;
  for (const char of text) {
    units += charWidthUnits(char, font);
  }
  return (units * size) / 1000;
}

export function wrapText(
  text: string,
  font: PdfFont,
  size: number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = words[0] ?? "";
    for (const word of words.slice(1)) {
      const candidate = `${current} ${word}`;
      if (measureText(candidate, font, size) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = word;
      }
    }
    lines.push(current);
  }
  return lines;
}

/** Encode a string as an ASCII PDF literal using WinAnsi octal escapes. */
export function encodePdfString(text: string): string {
  let out = "(";
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (char === "\\" || char === "(" || char === ")") {
      out += `\\${char}`;
    } else if (code >= 32 && code <= 126) {
      out += char;
    } else {
      const mapped = WIN_ANSI_MAP[char];
      if (!mapped) {
        throw new Error(
          `Unsupported PDF WinAnsi character: U+${code.toString(16).toUpperCase()}`,
        );
      }
      out += `\\${mapped[0].toString(8).padStart(3, "0")}`;
    }
  }
  return `${out})`;
}

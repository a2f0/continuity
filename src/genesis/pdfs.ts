import type { World } from "../canon/types";
import type { PdfMetadata } from "../export/pdfSeed";
import { renderSeededPdf } from "../render/pdf/renderPdf";

export interface BuiltPdf extends PdfMetadata {
  readonly bytes: Uint8Array;
}

export function renderAllPdfs(world: World): Map<string, BuiltPdf> {
  const result = new Map<string, BuiltPdf>();
  for (const spec of world.device.pdfs) {
    const rendered = renderSeededPdf(world, spec);
    result.set(spec.id, {
      bytes: rendered.bytes,
      byteLength: rendered.bytes.length,
      pageCount: rendered.pageCount,
    });
  }
  return result;
}

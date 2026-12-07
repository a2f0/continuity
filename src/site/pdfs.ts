import { assetUrl, escapeHtml as e, fileSize } from "./html";
import type { Gallery } from "./types";

export function pdfDocuments(gallery: Gallery): string {
  const cards = gallery.seedFiles
    .filter((file) => file.kind === "pdf")
    .map((file) => {
      const attachment = file.attachments[0];
      if (!attachment) throw new Error("Missing seeded PDF attachment");
      const path = `tearleads/${attachment.file}`;
      const asset = gallery.assets.find((item) => item.path === path);
      if (!asset) throw new Error(`Missing PDF gallery asset ${path}`);
      const { fileName, pageCount } = file.fields;
      const title = fileName ?? attachment.file;
      const pages = pageCount ?? "1";
      const pageLabel = pages === "1" ? "1 page" : `${pages} pages`;
      return `<article class="pdf-card"><span class="eyebrow">PDF · ${e(pageLabel)} · ${fileSize(asset.bytes)}</span><h4>${e(title)}</h4><div class="pdf-actions"><a class="text-link" href="${assetUrl(path)}">Open PDF <span aria-hidden="true">↗</span></a><a href="${assetUrl(path)}" download>Download <span aria-hidden="true">↓</span></a></div></article>`;
    })
    .join("");
  if (!cards) return "";
  return `<div class="pdf-section"><h3 class="subsection-title">Statements and filings</h3><div class="pdf-grid">${cards}</div></div>`;
}

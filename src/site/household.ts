import { assetUrl, escapeHtml as e, fileSize } from "./html";
import type { Gallery } from "./types";

function pdfDocuments(gallery: Gallery): string {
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
      return `<article class="pdf-card"><span class="eyebrow">PDF · ${e(pageLabel)} · ${fileSize(asset.bytes)}</span><h3>${e(title)}</h3><div class="pdf-actions"><a class="text-link" href="${assetUrl(path)}">Open PDF <span aria-hidden="true">↗</span></a><a href="${assetUrl(path)}" download>Download <span aria-hidden="true">↓</span></a></div></article>`;
    })
    .join("");
  if (!cards) return "";
  return `<div class="pdf-section"><h3 class="subsection-title">Statements and filings</h3><div class="pdf-grid">${cards}</div></div>`;
}

export function householdGallery(gallery: Gallery): string {
  const cards = gallery.seedFiles
    .filter((file) => ["image", "tool", "appliance"].includes(file.kind))
    .map((file) => {
      const { fileName, make, model, serialNumber, equipmentType } =
        file.fields;
      const typeLabel = equipmentType
        ?.split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
      const title =
        fileName?.replace(/\.jpg$/u, "") ?? `${typeLabel} ${make} ${model}`;
      const images = file.attachments
        .map((attachment, index) => {
          const path = `tearleads/${attachment.file}`;
          const asset = gallery.assets.find((asset) => asset.path === path);
          if (!asset?.image)
            throw new Error(`Missing household gallery image ${path}`);
          const label =
            attachment.slot === "receipt-image"
              ? "Purchase receipt"
              : `Photo ${index + 1}`;
          return `<figure><figcaption>${e(label)}</figcaption><a href="${assetUrl(path)}"><img src="${assetUrl(path)}" alt="${e(title)} — ${e(label)}" width="${asset.image.width}" height="${asset.image.height}" loading="lazy"></a></figure>`;
        })
        .join("");
      return `<article class="household-item"><h3>${e(title)}</h3>${serialNumber ? `<p>Serial: ${e(serialNumber)}</p>` : ""}${images}</article>`;
    })
    .join("");
  return `<section id="household" aria-labelledby="household-title"><div class="section-heading"><h2 id="household-title">Family and home.</h2><p>Fictional family photos, household inventory, statements, and filings.</p></div><div class="household-grid">${cards}</div>${pdfDocuments(gallery)}</section>`;
}

import { assetUrl, escapeHtml as e } from "./html";
import { pdfDocuments } from "./pdfs";
import type { Gallery } from "./types";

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

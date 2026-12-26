import { assetUrl, escapeHtml as e, fileSize } from "./html";
import { pdfDocuments } from "./pdfs";
import type { Gallery } from "./types";

function mediaCards(gallery: Gallery): string {
  const cards = gallery.seedFiles
    .filter((file) => file.kind === "audio" || file.kind === "video")
    .map((file) => {
      const attachment = file.attachments[0];
      if (!attachment) throw new Error(`Missing ${file.kind} attachment`);
      const path = `tearleads/${attachment.file}`;
      const asset = gallery.assets.find((item) => item.path === path);
      if (!asset) throw new Error(`Missing media gallery asset ${path}`);
      const { fileName, durationMs, width, height } = file.fields;
      const title = fileName ?? attachment.file;
      const durationSec = Math.round(Number(durationMs ?? "0") / 1000);
      const eyebrow =
        file.kind === "video"
          ? `Video · ${width ?? ""}×${height ?? ""} · ${durationSec}s · ${fileSize(asset.bytes)}`
          : `Audio · ${durationSec}s · ${fileSize(asset.bytes)}`;
      const player =
        file.kind === "video"
          ? `<video controls preload="metadata" src="${assetUrl(path)}" width="${e(width ?? "720")}" height="${e(height ?? "480")}"></video>`
          : `<audio controls preload="metadata" src="${assetUrl(path)}"></audio>`;
      return `<article class="media-card"><span class="eyebrow">${e(eyebrow)}</span><h4>${e(title)}</h4>${player}<div class="pdf-actions"><a class="text-link" href="${assetUrl(path)}" download>Download <span aria-hidden="true">↓</span></a></div></article>`;
    })
    .join("");
  if (!cards) return "";
  return `<div class="pdf-section"><h3 class="subsection-title">Audio and video</h3><div class="media-grid">${cards}</div></div>`;
}

export function householdGallery(gallery: Gallery): string {
  const cards = gallery.seedFiles
    .filter((file) =>
      ["image", "tool", "appliance", "vehicle"].includes(file.kind),
    )
    .map((file) => {
      const {
        fileName,
        make,
        model,
        serialNumber,
        equipmentType,
        year,
        licensePlate,
      } = file.fields;
      const typeLabel = equipmentType
        ?.split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
      const title =
        file.kind === "vehicle"
          ? `${year} ${make} ${model}`
          : (fileName?.replace(/\.jpg$/u, "") ??
            `${typeLabel} ${make} ${model}`);
      const subtitle = serialNumber
        ? `<p>Serial: ${e(serialNumber)}</p>`
        : licensePlate
          ? `<p>Plate: ${e(licensePlate)}</p>`
          : "";
      const media = file.attachments
        .map((attachment, index) => {
          const path = `tearleads/${attachment.file}`;
          const asset = gallery.assets.find((item) => item.path === path);
          if (attachment.mimeType === "application/pdf") {
            if (!asset) throw new Error(`Missing household PDF asset ${path}`);
            const pdfLabel =
              attachment.slot === "title" ? "Title PDF" : "Registration PDF";
            return `<p><a class="text-link" href="${assetUrl(path)}" download>${pdfLabel} (${fileSize(asset.bytes)}) <span aria-hidden="true">↓</span></a></p>`;
          }
          if (!asset?.image)
            throw new Error(`Missing household gallery image ${path}`);
          const label =
            attachment.slot === "receipt-image"
              ? "Purchase receipt"
              : `Photo ${index + 1}`;
          return `<figure><figcaption>${e(label)}</figcaption><a href="${assetUrl(path)}"><img src="${assetUrl(path)}" alt="${e(title)} — ${e(label)}" width="${asset.image.width}" height="${asset.image.height}" loading="lazy"></a></figure>`;
        })
        .join("");
      return `<article class="household-item"><h3>${e(title)}</h3>${subtitle}${media}</article>`;
    })
    .join("");
  return `<section id="household" aria-labelledby="household-title"><div class="section-heading"><h2 id="household-title">Family and home.</h2><p>Fictional family photos, household inventory, vehicles, media, statements, and filings.</p></div><div class="household-grid">${cards}</div>${mediaCards(gallery)}${pdfDocuments(gallery)}</section>`;
}

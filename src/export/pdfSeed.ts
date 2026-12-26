import { allFolders } from "../canon/derive";
import { ATTACHED_PDF_KINDS, type SeededPdf } from "../canon/pdfTypes";
import type { World } from "../canon/types";
import type { SeedFile, SeedFolder } from "./seedTypes";

export interface PdfMetadata {
  readonly byteLength: number;
  readonly pageCount: number;
}

export interface PdfExpectation {
  readonly title: string;
  readonly imageCount: number;
  readonly pageCount: number;
  readonly fields: Readonly<Record<string, string>>;
  /** The folder container holding the PDF, when not in the root. */
  readonly folder?: string;
}

export function pdfSeedFile(
  pdf: SeededPdf,
  rendered: ReadonlyMap<string, PdfMetadata>,
): SeedFile {
  const metadata = rendered.get(pdf.id);
  if (!metadata) throw new Error(`Missing rendered PDF metadata: ${pdf.id}`);
  return {
    id: pdf.id,
    kind: "pdf",
    fields: {
      fileName: pdf.fileName,
      mimeType: "application/pdf",
      sourceLastModified: String(Date.parse(pdf.issuedAt)),
      byteLength: String(metadata.byteLength),
      pageCount: String(metadata.pageCount),
    },
    attachments: [{ file: `${pdf.id}.pdf`, mimeType: "application/pdf" }],
  };
}

export function rootPdfFiles(
  world: World,
  rendered: ReadonlyMap<string, PdfMetadata>,
): SeedFile[] {
  const folderPdfIds = new Set(
    allFolders(world.device.tearleads.folders).flatMap(
      (folder) => folder.pdfs ?? [],
    ),
  );
  return world.device.pdfs
    .filter(
      (pdf) => !ATTACHED_PDF_KINDS.has(pdf.kind) && !folderPdfIds.has(pdf.id),
    )
    .map((pdf) => pdfSeedFile(pdf, rendered));
}

function flattenFolderPdfs(
  folders: readonly SeedFolder[],
): readonly { readonly file: SeedFile; readonly folder: string }[] {
  return folders.flatMap((folder) => [
    ...(folder.files ?? [])
      .filter((file) => file.kind === "pdf")
      .map((file) => ({ file, folder: folder.name })),
    ...flattenFolderPdfs(folder.folders ?? []),
  ]);
}

export function pdfExpectations(
  files: readonly SeedFile[],
  folders: readonly SeedFolder[] = [],
): PdfExpectation[] {
  const all: readonly { readonly file: SeedFile; readonly folder?: string }[] =
    [
      ...files.filter((file) => file.kind === "pdf").map((file) => ({ file })),
      ...flattenFolderPdfs(folders),
    ];
  return all.map(({ file, folder }) => {
    const { fileName = "", pageCount = "" } = file.fields;
    const pages = Number(pageCount);
    if (!fileName.trim() || !Number.isInteger(pages) || pages < 1) {
      throw new Error(`Invalid seeded PDF metadata for ${fileName}`);
    }
    return {
      title: fileName,
      imageCount: file.attachments.length,
      pageCount: pages,
      fields: file.fields,
      ...(folder ? { folder } : {}),
    };
  });
}

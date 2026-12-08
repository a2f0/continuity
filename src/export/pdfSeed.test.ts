import { describe, expect, test } from "bun:test";
import { world } from "../../canon/world";
import { loadHouseholdPhotos } from "../genesis/household";
import { buildDeviceFiles } from "../genesis/media";
import { renderAllPdfs } from "../genesis/pdfs";
import { pdfExpectations } from "./pdfSeed";
import { buildSeedExpectations, buildTearleadsSeed } from "./tearleadsSeed";

describe("PDF seed export", () => {
  const photos = loadHouseholdPhotos(world);
  const pdfs = renderAllPdfs(world);
  const deviceFiles = buildDeviceFiles(world);
  const seed = buildTearleadsSeed(world, photos, pdfs, deviceFiles);
  const expectations = buildSeedExpectations(seed);

  test("exports root and folder PDFs with tearleads file fields and unslotted attachments", () => {
    const rootPdfs = seed.files.filter((file) => file.kind === "pdf");
    const folderPdfs = seed.folders.flatMap((folder) =>
      (folder.files ?? [])
        .filter((file) => file.kind === "pdf")
        .map((file) => ({ folder: folder.name, file })),
    );
    expect(rootPdfs).toHaveLength(2);
    expect(folderPdfs).toHaveLength(1);
    expect(folderPdfs[0]?.folder).toBe("Family");
    for (const file of [...rootPdfs, ...folderPdfs.map((item) => item.file)]) {
      const { mimeType, byteLength, pageCount, sourceLastModified } =
        file.fields;
      expect(file.attachments).toHaveLength(1);
      expect(file.attachments[0]?.mimeType).toBe("application/pdf");
      expect(file.attachments[0]?.slot).toBeUndefined();
      expect(mimeType).toBe("application/pdf");
      expect(Number(byteLength)).toBeGreaterThan(1000);
      expect(Number(pageCount)).toBe(2);
      expect(Number(sourceLastModified)).toBeGreaterThan(0);
    }
  });

  test("records every seeded PDF in expectations with page counts and folder placement", () => {
    expect(expectations.pdfs).toEqual([
      expect.objectContaining({
        title: "Alder Grove Bank Statement - Sep 2026.pdf",
        imageCount: 1,
        pageCount: 2,
      }),
      expect.objectContaining({
        title: "Reyes-Okafor Marriage Record Filing - 2019.pdf",
        imageCount: 1,
        pageCount: 2,
      }),
      expect.objectContaining({
        title: "88 Juniper Lane Mortgage Statement - Sep 2026.pdf",
        imageCount: 1,
        pageCount: 2,
        folder: "Family",
      }),
    ]);
    expect(expectations.pdfs[0]?.folder).toBeUndefined();
    expect(expectations.pdfs[1]?.folder).toBeUndefined();
  });

  test("rejects missing PDF metadata, unknown folder PDF IDs, and invalid expectations", () => {
    expect(() =>
      buildTearleadsSeed(world, photos, new Map(), deviceFiles),
    ).toThrow("Missing rendered PDF metadata");
    const badFolder = {
      ...world,
      device: {
        ...world.device,
        tearleads: {
          ...world.device.tearleads,
          folders: world.device.tearleads.folders.map((folder, index) =>
            index === 0 ? { ...folder, pdfs: ["unknown-pdf"] } : folder,
          ),
        },
      },
    };
    expect(() =>
      buildTearleadsSeed(badFolder, photos, pdfs, deviceFiles),
    ).toThrow("Unknown PDF in folder Family: unknown-pdf");
    expect(() =>
      pdfExpectations([
        {
          kind: "pdf",
          fields: { fileName: "Broken.pdf", pageCount: "0" },
          attachments: [{ file: "broken.pdf", mimeType: "application/pdf" }],
        },
      ]),
    ).toThrow("Invalid seeded PDF metadata for Broken.pdf");
  });
});

import { describe, expect, test } from "bun:test";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { world } from "../../canon/world";
import { repoPath } from "../paths";
import { buildDeviceFiles } from "./media";

function copyMediaFixture(): string {
  const root = mkdtempSync(join(tmpdir(), "continuity-media-"));
  cpSync(repoPath("assets", "media"), join(root, "media"), {
    recursive: true,
  });
  cpSync(repoPath("assets", "household"), join(root, "household"), {
    recursive: true,
  });
  return root;
}

describe("buildDeviceFiles", () => {
  test("builds verified audio, video, and generic files from canon", () => {
    const built = buildDeviceFiles(world);
    expect(built.audio.size).toBe(1);
    expect(built.videos.size).toBe(1);
    expect(built.generic.size).toBe(2);
    const clip = built.videos.get("waterfront-walk-clip");
    expect(clip).toMatchObject({
      width: 720,
      height: 480,
      durationMs: 4000,
    });
    expect(clip?.byteLength).toBeGreaterThan(10_000);
  });

  test("rejects non-MP4 bytes", () => {
    const root = copyMediaFixture();
    try {
      writeFileSync(
        join(root, "media", "waterfront-walk-clip.mp4"),
        new Uint8Array([0, 1, 2, 3]),
      );
      expect(() => buildDeviceFiles(world, root)).toThrow(
        "Invalid MP4 container metadata: waterfront-walk-clip",
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  for (const [label, patch] of [
    ["hash mismatch", { mediaSha256: "0".repeat(64) }],
    ["mismatched width", { width: 1280 }],
    ["mismatched height", { height: 720 }],
    ["mismatched durationMs", { durationMs: 5000 }],
  ] as const) {
    test(`rejects video provenance with ${label}`, () => {
      const root = copyMediaFixture();
      try {
        const metaPath = join(root, "media", "waterfront-walk-clip.json");
        const meta = JSON.parse(readFileSync(metaPath, "utf8")) as Record<
          string,
          unknown
        >;
        writeFileSync(metaPath, JSON.stringify({ ...meta, ...patch }));
        expect(() => buildDeviceFiles(world, root)).toThrow(
          "Unrecorded or edited media clip: waterfront-walk-clip",
        );
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    });
  }
});

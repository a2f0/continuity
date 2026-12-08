import { describe, expect, test } from "bun:test";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { world } from "../../canon/world";
import { repoPath } from "../paths";
import { buildDeviceFiles } from "./media";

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

  test("rejects a tampered video clip whose bytes do not match provenance", () => {
    const root = mkdtempSync(join(tmpdir(), "continuity-media-"));
    try {
      cpSync(repoPath("assets", "media"), join(root, "media"), {
        recursive: true,
      });
      cpSync(repoPath("assets", "household"), join(root, "household"), {
        recursive: true,
      });
      writeFileSync(
        join(root, "media", "waterfront-walk-clip.mp4"),
        new Uint8Array([0, 1, 2, 3]),
      );
      expect(() => buildDeviceFiles(world, root)).toThrow(
        "Unrecorded or edited media clip: waterfront-walk-clip",
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isIsoDate } from "../canon/dates";
import type { World } from "../canon/types";
import { repoPath } from "../paths";
import { type RenderedAudio, renderWavAudio } from "../render/audio";

export interface BuiltVideo {
  readonly bytes: Uint8Array;
  readonly byteLength: number;
  readonly width: number;
  readonly height: number;
  readonly durationMs: number;
}

export interface BuiltGenericFile {
  readonly fileName: string;
  readonly bytes: Uint8Array;
  readonly byteLength: number;
}

export interface BuiltDeviceFiles {
  readonly audio: ReadonlyMap<string, RenderedAudio>;
  readonly videos: ReadonlyMap<string, BuiltVideo>;
  readonly generic: ReadonlyMap<string, BuiltGenericFile>;
}

const MAX_VIDEO_BYTES = 3 * 1024 * 1024;

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function loadVideoClip(
  id: string,
  sourcePhoto: string | undefined,
  root: string,
): BuiltVideo {
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(id)) {
    throw new Error(`Invalid media clip id: ${id}`);
  }
  const bytes = readFileSync(join(root, "media", `${id}.mp4`));
  if (bytes.length === 0 || bytes.length > MAX_VIDEO_BYTES) {
    throw new Error(`Invalid video clip size: ${id}`);
  }
  const provenance: unknown = JSON.parse(
    readFileSync(join(root, "media", `${id}.json`), "utf8"),
  );
  if (!record(provenance)) {
    throw new Error(`Invalid media provenance: ${id}`);
  }
  const {
    generator,
    generatedOn,
    mediaSha256,
    width,
    height,
    durationMs,
    sourceReferences,
  } = provenance;
  if (
    typeof generator !== "string" ||
    !generator.trim() ||
    typeof generatedOn !== "string" ||
    !isIsoDate(generatedOn) ||
    mediaSha256 !== sha256(bytes) ||
    typeof width !== "number" ||
    !Number.isInteger(width) ||
    width <= 0 ||
    typeof height !== "number" ||
    !Number.isInteger(height) ||
    height <= 0 ||
    typeof durationMs !== "number" ||
    !Number.isInteger(durationMs) ||
    durationMs <= 0
  ) {
    throw new Error(`Unrecorded or edited media clip: ${id}`);
  }
  if (sourcePhoto !== undefined) {
    if (!record(sourceReferences)) {
      throw new Error(`Missing sourceReferences on media clip: ${id}`);
    }
    const expectedHash = sha256(
      readFileSync(join(root, "household", `${sourcePhoto}.jpg`)),
    );
    if (sourceReferences[sourcePhoto] !== expectedHash) {
      throw new Error(`Stale source reference on media clip: ${id}`);
    }
  }
  return {
    bytes,
    byteLength: bytes.length,
    width,
    height,
    durationMs,
  };
}

/** Build deterministic audio + generic files and verify source video clips. */
export function buildDeviceFiles(
  world: World,
  root = repoPath("assets"),
): BuiltDeviceFiles {
  const { files } = world.device;
  const audio = new Map<string, RenderedAudio>();
  const videos = new Map<string, BuiltVideo>();
  const generic = new Map<string, BuiltGenericFile>();
  if (!files) return { audio, videos, generic };

  for (const clip of files.audio) {
    audio.set(clip.id, renderWavAudio(clip));
  }
  for (const clip of files.videos) {
    videos.set(clip.id, loadVideoClip(clip.id, clip.sourcePhoto, root));
  }
  const encoder = new TextEncoder();
  for (const item of files.generic) {
    const bytes = encoder.encode(item.content);
    generic.set(item.id, {
      fileName: `${item.id}.${item.extension}`,
      bytes,
      byteLength: bytes.length,
    });
  }
  return { audio, videos, generic };
}

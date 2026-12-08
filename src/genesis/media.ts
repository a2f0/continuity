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

interface ParsedMp4Metadata {
  readonly width: number;
  readonly height: number;
  readonly durationMs: number;
}

function readBoxType(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(
    bytes[offset] ?? 0,
    bytes[offset + 1] ?? 0,
    bytes[offset + 2] ?? 0,
    bytes[offset + 3] ?? 0,
  );
}

function parseMvhd(
  bytes: Uint8Array,
  view: DataView,
  payloadStart: number,
  boxEnd: number,
): number | undefined {
  const version = bytes[payloadStart];
  if (version === 0 && payloadStart + 20 <= boxEnd) {
    const timescale = view.getUint32(payloadStart + 12, false);
    const duration = view.getUint32(payloadStart + 16, false);
    return timescale > 0
      ? Math.round((duration / timescale) * 1000)
      : undefined;
  }
  if (version === 1 && payloadStart + 32 <= boxEnd) {
    const timescale = view.getUint32(payloadStart + 20, false);
    const duration = Number(view.getBigUint64(payloadStart + 24, false));
    return timescale > 0
      ? Math.round((duration / timescale) * 1000)
      : undefined;
  }
  return undefined;
}

function parseTkhd(
  bytes: Uint8Array,
  view: DataView,
  payloadStart: number,
  boxEnd: number,
): { readonly width: number; readonly height: number } | undefined {
  const version = bytes[payloadStart];
  const widthOffset = version === 1 ? 88 : version === 0 ? 76 : -1;
  if (widthOffset < 0 || payloadStart + widthOffset + 8 > boxEnd) {
    return undefined;
  }
  const width = view.getUint32(payloadStart + widthOffset, false) >>> 16;
  const height = view.getUint32(payloadStart + widthOffset + 4, false) >>> 16;
  return width > 0 && height > 0 ? { width, height } : undefined;
}

interface Mp4Box {
  readonly type: string;
  readonly payloadStart: number;
  readonly end: number;
}

function readMp4Box(
  bytes: Uint8Array,
  view: DataView,
  offset: number,
  limit: number,
): Mp4Box | undefined {
  if (offset + 8 > limit) return undefined;
  let size = view.getUint32(offset, false);
  const type = readBoxType(bytes, offset + 4);
  let headerSize = 8;
  if (size === 1) {
    if (offset + 16 > limit) return undefined;
    size = Number(view.getBigUint64(offset + 8, false));
    headerSize = 16;
  } else if (size === 0) {
    size = limit - offset;
  }
  if (size < headerSize || offset + size > limit) return undefined;
  return { type, payloadStart: offset + headerSize, end: offset + size };
}

/** Parse ISO BMFF (`ftyp` + `moov`/`mvhd`/`tkhd`) dimensions and duration. */
function parseMp4Metadata(bytes: Uint8Array): ParsedMp4Metadata | undefined {
  if (bytes.length < 16 || readBoxType(bytes, 4) !== "ftyp") return undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let durationMs: number | undefined;
  let dims: { readonly width: number; readonly height: number } | undefined;

  const scan = (start: number, end: number): void => {
    let offset = start;
    while (offset < end) {
      const box = readMp4Box(bytes, view, offset, end);
      if (!box) return;
      if (box.type === "mvhd" && durationMs === undefined) {
        durationMs = parseMvhd(bytes, view, box.payloadStart, box.end);
      } else if (box.type === "tkhd" && dims === undefined) {
        dims = parseTkhd(bytes, view, box.payloadStart, box.end);
      } else if (box.type === "moov" || box.type === "trak") {
        scan(box.payloadStart, box.end);
      }
      offset = box.end;
    }
  };

  scan(0, bytes.length);
  if (!dims || durationMs === undefined) return undefined;
  return { width: dims.width, height: dims.height, durationMs };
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
  const parsed = parseMp4Metadata(bytes);
  if (!parsed) {
    throw new Error(`Invalid MP4 container metadata: ${id}`);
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
    width !== parsed.width ||
    height !== parsed.height ||
    durationMs !== parsed.durationMs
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
    width: parsed.width,
    height: parsed.height,
    durationMs: parsed.durationMs,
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
  for (const item of files.generic) {
    const bytes = new TextEncoder().encode(item.content);
    generic.set(item.id, {
      fileName: `${item.id}.${item.extension}`,
      bytes,
      byteLength: bytes.length,
    });
  }
  return { audio, videos, generic };
}

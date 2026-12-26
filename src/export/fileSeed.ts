import { allFolders } from "../canon/derive";
import type {
  AudioClip,
  EnvFileSpec,
  GenericFileSpec,
  JsonFileSpec,
  VideoClip,
} from "../canon/fileTypes";
import type { World } from "../canon/types";
import type { BuiltDeviceFiles } from "../genesis/media";
import type { SeedFile } from "./seedTypes";

function audioSeedFile(clip: AudioClip, built: BuiltDeviceFiles): SeedFile {
  const metadata = built.audio.get(clip.id);
  if (!metadata) throw new Error(`Missing rendered audio metadata: ${clip.id}`);
  return {
    id: clip.id,
    kind: "audio",
    fields: {
      fileName: clip.fileName,
      mimeType: "audio/wav",
      sourceLastModified: String(Date.parse(clip.recordedAt)),
      byteLength: String(metadata.byteLength),
      durationMs: String(metadata.durationMs),
    },
    attachments: [{ file: `${clip.id}.wav`, mimeType: "audio/wav" }],
  };
}

export function videoSeedFile(
  clip: VideoClip,
  built: BuiltDeviceFiles,
): SeedFile {
  const metadata = built.videos.get(clip.id);
  if (!metadata) throw new Error(`Missing video metadata: ${clip.id}`);
  return {
    id: clip.id,
    kind: "video",
    fields: {
      fileName: clip.fileName,
      mimeType: "video/mp4",
      sourceLastModified: String(Date.parse(clip.recordedAt)),
      byteLength: String(metadata.byteLength),
      durationMs: String(metadata.durationMs),
      width: String(metadata.width),
      height: String(metadata.height),
    },
    attachments: [{ file: `${clip.id}.mp4`, mimeType: "video/mp4" }],
  };
}

export function genericSeedFile(
  item: GenericFileSpec,
  built: BuiltDeviceFiles,
): SeedFile {
  const metadata = built.generic.get(item.id);
  if (!metadata) throw new Error(`Missing generic file metadata: ${item.id}`);
  return {
    id: item.id,
    kind: "generic_file",
    fields: {
      fileName: item.fileName,
      mimeType: item.mimeType,
      sourceLastModified: String(Date.parse(item.modifiedAt)),
      byteLength: String(metadata.byteLength),
    },
    attachments: [{ file: metadata.fileName, mimeType: item.mimeType }],
  };
}

export function envSeedFile(item: EnvFileSpec): SeedFile {
  return {
    id: item.id,
    kind: "env_file",
    fields: { fileName: item.fileName },
    attachments: [],
    rows: item.variables.map(({ key, value }) => ({ key, value })),
  };
}

export function jsonSeedFile(item: JsonFileSpec): SeedFile {
  return {
    id: item.id,
    kind: "json_file",
    fields: { fileName: item.fileName },
    attachments: [],
    text: `${JSON.stringify(item.data, null, 2)}\n`,
  };
}

export function rootDeviceFiles(
  world: World,
  built: BuiltDeviceFiles,
): SeedFile[] {
  const { files } = world.device;
  if (!files) return [];
  const folders = allFolders(world.device.tearleads.folders);
  const externalJson = (world.device.tearleads.externalShares ?? []).flatMap(
    (share) => share.folders.flatMap((folder) => folder.jsonFiles ?? []),
  );
  const folderVideos = new Set(folders.flatMap((f) => f.videos ?? []));
  const folderGeneric = new Set(folders.flatMap((f) => f.genericFiles ?? []));
  const folderEnv = new Set(folders.flatMap((f) => f.envFiles ?? []));
  const folderJson = new Set([
    ...folders.flatMap((f) => f.jsonFiles ?? []),
    ...externalJson,
  ]);
  return [
    ...files.audio.map((clip) => audioSeedFile(clip, built)),
    ...files.videos
      .filter((clip) => !folderVideos.has(clip.id))
      .map((clip) => videoSeedFile(clip, built)),
    ...files.generic
      .filter((item) => !folderGeneric.has(item.id))
      .map((item) => genericSeedFile(item, built)),
    ...files.env.filter((item) => !folderEnv.has(item.id)).map(envSeedFile),
    ...files.json.filter((item) => !folderJson.has(item.id)).map(jsonSeedFile),
  ];
}

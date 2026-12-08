import type { DeviceFiles } from "../fileTypes";
import type { World } from "../types";
import { isOffsetTimestamp } from "./household";
import { duplicates } from "./identifiers";

const ENV_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
const EXTENSION_PATTERN = /^[a-z0-9]+$/;
const MIME_PATTERN = /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/i;

function checkTimestamp(
  where: string,
  value: string,
  asOf: string,
  problems: string[],
): void {
  if (!isOffsetTimestamp(value)) {
    problems.push(`${where}: invalid timestamp ${value}`);
  } else if (value.slice(0, 10) > asOf) {
    problems.push(`${where}: timestamp ${value} is after story date`);
  }
}

function checkAudioFiles(audio: DeviceFiles["audio"], asOf: string): string[] {
  const problems: string[] = [];
  for (const clip of audio) {
    const where = `audio ${clip.id}`;
    if (!clip.fileName.trim() || !clip.fileName.endsWith(".wav")) {
      problems.push(`${where}: fileName must end in .wav`);
    }
    checkTimestamp(where, clip.recordedAt, asOf, problems);
    if (
      !Number.isInteger(clip.durationMs) ||
      clip.durationMs < 500 ||
      clip.durationMs > 60_000
    ) {
      problems.push(`${where}: durationMs must be between 500 and 60000`);
    }
    if (
      clip.notesHz.length === 0 ||
      clip.notesHz.some((hz) => !Number.isFinite(hz) || hz < 80 || hz > 4000)
    ) {
      problems.push(`${where}: notesHz must list frequencies in 80..4000 Hz`);
    }
  }
  return problems;
}

function checkVideoFiles(
  videos: DeviceFiles["videos"],
  world: World,
): string[] {
  const problems: string[] = [];
  const photoIds = new Set(
    world.device.household.photos.map((photo) => photo.id),
  );
  for (const clip of videos) {
    const where = `video ${clip.id}`;
    if (!clip.fileName.trim() || !clip.fileName.endsWith(".mp4")) {
      problems.push(`${where}: fileName must end in .mp4`);
    }
    checkTimestamp(where, clip.recordedAt, world.asOf, problems);
    if (clip.sourcePhoto !== undefined && !photoIds.has(clip.sourcePhoto)) {
      problems.push(`${where}: unknown sourcePhoto ${clip.sourcePhoto}`);
    }
  }
  return problems;
}

function checkGenericFiles(
  generic: DeviceFiles["generic"],
  asOf: string,
): string[] {
  const problems: string[] = [];
  for (const item of generic) {
    const where = `generic file ${item.id}`;
    if (!EXTENSION_PATTERN.test(item.extension)) {
      problems.push(`${where}: extension must be lowercase alphanumeric`);
    }
    if (!item.fileName.trim()) {
      problems.push(`${where}: fileName cannot be blank`);
    }
    if (!MIME_PATTERN.test(item.mimeType)) {
      problems.push(`${where}: invalid mimeType ${item.mimeType}`);
    }
    checkTimestamp(where, item.modifiedAt, asOf, problems);
    if (!item.content.trim() || item.content.includes("\0")) {
      problems.push(
        `${where}: content must be non-empty UTF-8 text without NUL bytes`,
      );
    }
  }
  return problems;
}

function checkEnvFiles(envFiles: DeviceFiles["env"]): string[] {
  const problems: string[] = [];
  for (const item of envFiles) {
    const where = `env file ${item.id}`;
    if (!item.fileName.trim()) {
      problems.push(`${where}: fileName cannot be blank`);
    }
    if (item.variables.length === 0) {
      problems.push(`${where}: needs at least one variable`);
    }
    for (const variable of item.variables) {
      if (!ENV_KEY_PATTERN.test(variable.key)) {
        problems.push(`${where}: invalid variable key ${variable.key}`);
      }
      if (!variable.value.trim()) {
        problems.push(`${where}: variable ${variable.key} has a blank value`);
      }
    }
    problems.push(
      ...duplicates(item.variables.map((v) => v.key)).map(
        (key) => `${where}: duplicate variable ${key}`,
      ),
    );
  }
  return problems;
}

function checkJsonFiles(jsonFiles: DeviceFiles["json"]): string[] {
  const problems: string[] = [];
  for (const item of jsonFiles) {
    const where = `json file ${item.id}`;
    if (!item.fileName.trim() || !item.fileName.endsWith(".json")) {
      problems.push(`${where}: fileName must end in .json`);
    }
    if (Object.keys(item.data).length === 0) {
      problems.push(`${where}: data must have at least one property`);
    }
  }
  return problems;
}

export function checkDeviceFiles(world: World): string[] {
  const { files } = world.device;
  if (!files) return [];
  return [
    ...checkAudioFiles(files.audio, world.asOf),
    ...checkVideoFiles(files.videos, world),
    ...checkGenericFiles(files.generic, world.asOf),
    ...checkEnvFiles(files.env),
    ...checkJsonFiles(files.json),
  ];
}

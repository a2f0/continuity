import { describe, expect, test } from "bun:test";
import { world } from "../../../canon/world";
import { checkDeviceFiles } from "./files";

describe("checkDeviceFiles", () => {
  test("accepts the canonical device files", () => {
    expect(checkDeviceFiles(world)).toEqual([]);
  });

  test("rejects NUL bytes in generic files and invalid env variable keys", () => {
    const broken = {
      ...world,
      device: {
        ...world.device,
        files: {
          audio: [
            {
              id: "bad-audio",
              fileName: "clip.mp3",
              recordedAt: "2026-12-01T00:00:00Z",
              durationMs: 100,
              notesHz: [],
            },
          ],
          videos: [
            {
              id: "bad-video",
              fileName: "clip.mov",
              recordedAt: "2026-09-20T12:00:00-07:00",
              sourcePhoto: "missing-photo",
            },
          ],
          generic: [
            {
              id: "bad-generic",
              extension: "BIN",
              fileName: "bad.bin",
              mimeType: "not-a-mime",
              modifiedAt: "2026-09-20T12:00:00-07:00",
              content: "abc\0def",
            },
          ],
          env: [
            {
              id: "bad-env",
              fileName: ".env",
              variables: [
                { key: "123BAD", value: "x" },
                { key: "DUP", value: "a" },
                { key: "DUP", value: "b" },
              ],
            },
          ],
          json: [
            {
              id: "bad-json",
              fileName: "bad.txt",
              data: {},
            },
          ],
        },
      },
    };
    const problems = checkDeviceFiles(broken);
    expect(problems.some((p) => p.includes("bad-audio"))).toBe(true);
    expect(problems.some((p) => p.includes("bad-video"))).toBe(true);
    expect(problems.some((p) => p.includes("NUL bytes"))).toBe(true);
    expect(problems.some((p) => p.includes("123BAD"))).toBe(true);
    expect(problems.some((p) => p.includes("duplicate variable DUP"))).toBe(
      true,
    );
    expect(problems.some((p) => p.includes("bad-json"))).toBe(true);
  });

  test("rejects generic files colliding with reserved names or other tearleads outputs", () => {
    const existingFiles = world.device.files;
    if (!existingFiles) throw new Error("Missing device files fixture");
    const colliding = {
      ...world,
      device: {
        ...world.device,
        files: {
          ...existingFiles,
          generic: [
            {
              id: "seed",
              extension: "json",
              fileName: "seed.json",
              mimeType: "application/json",
              modifiedAt: "2026-09-20T12:00:00-07:00",
              content: "{}",
            },
            {
              id: "alder-grove-statement-2026-09",
              extension: "pdf",
              fileName: "clash.pdf",
              mimeType: "application/pdf",
              modifiedAt: "2026-09-20T12:00:00-07:00",
              content: "%PDF",
            },
          ],
        },
      },
    };
    const problems = checkDeviceFiles(colliding);
    expect(problems).toContain(
      "generic file seed: output name seed.json collides with another tearleads file",
    );
    expect(problems).toContain(
      "generic file alder-grove-statement-2026-09: output name alder-grove-statement-2026-09.pdf collides with another tearleads file",
    );
  });
});

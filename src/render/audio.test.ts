import { describe, expect, test } from "bun:test";
import { renderWavAudio } from "./audio";

describe("renderWavAudio", () => {
  const clip = {
    id: "test-chime",
    fileName: "Test Chime.wav",
    recordedAt: "2026-09-28T09:00:00-07:00",
    durationMs: 1000,
    notesHz: [440, 660],
  } as const;

  test("emits a deterministic 16 kHz mono 16-bit PCM WAV", () => {
    const first = renderWavAudio(clip);
    const second = renderWavAudio(clip);
    expect(first.bytes).toEqual(second.bytes);
    expect(first.durationMs).toBe(1000);
    expect(first.byteLength).toBe(44 + 16_000 * 2);

    const header = new TextDecoder("ascii").decode(first.bytes.subarray(0, 12));
    expect(header.slice(0, 4)).toBe("RIFF");
    expect(header.slice(8, 12)).toBe("WAVE");

    const view = new DataView(
      first.bytes.buffer,
      first.bytes.byteOffset,
      first.bytes.byteLength,
    );
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint16(34, true)).toBe(16);

    // Ensure the rendered waveform is non-silent.
    let peak = 0;
    for (let i = 44; i < first.bytes.length; i += 2) {
      peak = Math.max(peak, Math.abs(view.getInt16(i, true)));
    }
    expect(peak).toBeGreaterThan(5000);
  });
});

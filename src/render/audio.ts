import type { AudioClip } from "../canon/fileTypes";

// Deterministic pure-TypeScript 16-bit mono 16 kHz PCM WAV synthesizer.
// Produces byte-for-byte identical audio on macOS and Linux with zero host
// tool dependencies or clocks, playing a warm bell/marimba chime motif.

const SAMPLE_RATE = 16_000;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;
const BYTES_PER_SAMPLE = BITS_PER_SAMPLE / 8;
const WAV_HEADER_BYTES = 44;

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

export interface RenderedAudio {
  readonly bytes: Uint8Array;
  readonly byteLength: number;
  readonly durationMs: number;
}

export function renderWavAudio(clip: AudioClip): RenderedAudio {
  const totalSamples = Math.round((clip.durationMs / 1000) * SAMPLE_RATE);
  const dataBytes = totalSamples * CHANNELS * BYTES_PER_SAMPLE;
  const bytes = new Uint8Array(WAV_HEADER_BYTES + dataBytes);
  const view = new DataView(bytes.buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, CHANNELS, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * CHANNELS * BYTES_PER_SAMPLE, true);
  view.setUint16(32, CHANNELS * BYTES_PER_SAMPLE, true);
  view.setUint16(34, BITS_PER_SAMPLE, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataBytes, true);

  const noteCount = clip.notesHz.length;
  const noteStrideSec = clip.durationMs / 1000 / Math.max(1, noteCount + 0.6);

  for (let sample = 0; sample < totalSamples; sample += 1) {
    const t = sample / SAMPLE_RATE;
    let sum = 0;
    for (let index = 0; index < noteCount; index += 1) {
      const start = index * noteStrideSec;
      if (t < start) continue;
      const localT = t - start;
      const hz = clip.notesHz[index] ?? 440;
      const attack = Math.min(1, localT / 0.012);
      const decay = Math.exp(-localT * 3.2);
      const env = attack * decay;
      const wave =
        0.65 * Math.sin(2 * Math.PI * hz * localT) +
        0.25 * Math.sin(2 * Math.PI * hz * 2 * localT) * Math.exp(-localT * 2) +
        0.1 * Math.sin(2 * Math.PI * hz * 3 * localT) * Math.exp(-localT * 4);
      sum += wave * env;
    }
    const fadeOut =
      sample > totalSamples - 800 ? (totalSamples - sample) / 800 : 1;
    const clamped = Math.max(-1, Math.min(1, sum * 0.42 * fadeOut));
    const pcm = Math.round(clamped * 32_767);
    view.setInt16(WAV_HEADER_BYTES + sample * BYTES_PER_SAMPLE, pcm, true);
  }

  return {
    bytes,
    byteLength: bytes.length,
    durationMs: clip.durationMs,
  };
}

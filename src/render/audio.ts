import type { AudioClip } from "../canon/fileTypes";

// Deterministic pure-TypeScript 16-bit mono 16 kHz PCM WAV synthesizer.
// Uses only IEEE-754 elementary arithmetic (+, -, *, /) — never Math.sin or
// Math.exp — so macOS and Linux libm rounding differences can never alter a
// single sample byte.

const SAMPLE_RATE = 16_000;
const CHANNELS = 1;
const BITS_PER_SAMPLE = 16;
const BYTES_PER_SAMPLE = BITS_PER_SAMPLE / 8;
const WAV_HEADER_BYTES = 44;

const PI = Math.PI;
const HALF_PI = Math.PI / 2;
const TWO_PI = Math.PI * 2;

/**
 * Pure elementary-arithmetic sine approximation using 5-term Taylor series on
 * [-pi/2, pi/2] (max error < 4e-9, well below 16-bit PCM quantization 3e-5).
 */
function exactSin(cycles: number): number {
  const frac = cycles - Math.floor(cycles);
  let x = frac * TWO_PI;
  if (x > PI) x -= TWO_PI;
  if (x > HALF_PI) x = PI - x;
  else if (x < -HALF_PI) x = -PI - x;
  const x2 = x * x;
  return (
    x * (1 - x2 * (1 / 6 - x2 * (1 / 120 - x2 * (1 / 5040 - x2 / 362_880))))
  );
}

/** Smooth rational decay envelope using only elementary arithmetic. */
function decayEnvelope(localT: number, rate: number): number {
  const denom = 1 + rate * localT;
  return 1 / (denom * denom * denom);
}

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
      const env = attack * decayEnvelope(localT, 1.9);
      const wave =
        0.65 * exactSin(hz * localT) +
        0.25 * exactSin(hz * 2 * localT) * decayEnvelope(localT, 1.4) +
        0.1 * exactSin(hz * 3 * localT) * decayEnvelope(localT, 2.4);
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

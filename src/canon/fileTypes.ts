// Canonical source facts for structured personal records and non-PDF file
// documents (audio clips, video clips, generic text files, .env files, and
// JSON files) seeded into tearleads.

export interface AudioClip {
  /** Stable kebab-case ID; attachment is `<id>.wav` in `genesis/tearleads/`. */
  readonly id: string;
  /** File name shown in tearleads (must end in `.wav`). */
  readonly fileName: string;
  /** Wall-clock recording timestamp with explicit UTC offset. */
  readonly recordedAt: string;
  /** Clip length in milliseconds (synthesized deterministically). */
  readonly durationMs: number;
  /** Musical motif frequencies in Hz played sequentially as a gentle chime. */
  readonly notesHz: readonly number[];
}

export interface VideoClip {
  /** Stable kebab-case ID; source is `assets/media/<id>.mp4`. */
  readonly id: string;
  /** File name shown in tearleads (must end in `.mp4`). */
  readonly fileName: string;
  /** Wall-clock recording timestamp with explicit UTC offset. */
  readonly recordedAt: string;
  /** Source household photo ID the clip was derived from, if any. */
  readonly sourcePhoto?: string;
}

export interface GenericFileSpec {
  /** Stable kebab-case ID; attachment is `<id>.<ext>` in `genesis/tearleads/`. */
  readonly id: string;
  /** Attachment extension without a leading dot (e.g. "gpx", "csv"). */
  readonly extension: string;
  /** File name shown in tearleads. */
  readonly fileName: string;
  /** Non-media text MIME type (e.g. "application/gpx+xml", "text/csv"). */
  readonly mimeType: string;
  /** Wall-clock modified timestamp with explicit UTC offset. */
  readonly modifiedAt: string;
  /** Deterministic UTF-8 file contents (must contain no NUL bytes). */
  readonly content: string;
}

export interface EnvFileSpec {
  /** Stable kebab-case ID. */
  readonly id: string;
  /** File name shown in tearleads (e.g. ".env.local"). */
  readonly fileName: string;
  readonly variables: readonly {
    readonly key: string;
    readonly value: string;
  }[];
}

export interface JsonFileSpec {
  /** Stable kebab-case ID. */
  readonly id: string;
  /** File name shown in tearleads (must end in `.json`). */
  readonly fileName: string;
  /** JSON value serialized with 2-space indentation into the document's `text`. */
  readonly data: Readonly<Record<string, unknown>>;
}

export interface DeviceFiles {
  readonly audio: readonly AudioClip[];
  readonly videos: readonly VideoClip[];
  readonly generic: readonly GenericFileSpec[];
  readonly env: readonly EnvFileSpec[];
  readonly json: readonly JsonFileSpec[];
}

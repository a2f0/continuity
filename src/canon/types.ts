// The canon schema: the hand-maintained facts every generated artifact is
// derived from. Canon records what is true about a character; anything that
// can be computed from those facts (ages, expiration dates, MRZ lines, display
// names) is derived in derive.ts instead of stored, so it cannot drift.

import type { DeviceFiles } from "./fileTypes";
import type { Household } from "./householdTypes";
import type { SeededPdf } from "./pdfTypes";

/** A calendar date written as YYYY-MM-DD. */
export type IsoDate = string;

/** Document sex marker, as printed on AAMVA cards and ICAO passports. */
export type Sex = "F" | "M" | "X";

/** AAMVA eye color codes. */
export type EyeColor =
  "BLK" | "BLU" | "BRO" | "DIC" | "GRN" | "GRY" | "HAZ" | "MAR" | "PNK";

/** AAMVA hair color codes. */
export type HairColor =
  "BAL" | "BLK" | "BLN" | "BRO" | "GRY" | "RED" | "SDY" | "UNK" | "WHI";

export type HairStyle =
  | "bald"
  | "bob"
  | "bun"
  | "buzz"
  | "curly"
  | "fade"
  | "long"
  | "ponytail"
  | "short"
  | "twists";

export type FacialHair = "beard" | "mustache" | "stubble";

export type SignatureFont =
  | "dawning-of-a-new-day"
  | "herr-von-muellerhoff"
  | "homemade-apple"
  | "la-belle-aurore"
  | "mrs-saint-delafield";

export type RelationshipKind =
  | "child"
  | "coworker"
  | "friend"
  | "manager"
  | "neighbor"
  | "parent"
  | "partner"
  | "report"
  | "sibling"
  | "spouse";

export interface PersonName {
  readonly given: string;
  readonly middle?: string;
  readonly family: string;
  /** The first name friends use and an address book stores, if not `given`. */
  readonly preferred?: string;
}

export interface PostalAddress {
  readonly street: string;
  readonly unit?: string;
  readonly city: string;
  /** Jurisdiction code, e.g. "CS" for Cascadia. */
  readonly region: string;
  readonly postalCode: string;
  readonly country: string;
}

export interface Phone {
  readonly label: "home" | "mobile" | "work";
  /** Formatted as "(NPA) 555-01XX", the range reserved for fiction. */
  readonly number: string;
}

export interface Email {
  readonly label: "personal" | "work";
  /** Must use a domain reserved for documentation (RFC 2606). */
  readonly address: string;
}

export interface Occupation {
  readonly title: string;
  readonly organization: string;
  readonly department?: string;
  readonly workAddress?: PostalAddress;
}

export interface Appearance {
  readonly heightCm: number;
  readonly weightKg: number;
  readonly eyes: EyeColor;
  readonly hair: HairColor;
  /** Hex colors used by the placeholder portrait until a photo exists. */
  readonly skinTone: string;
  readonly hairColor: string;
  readonly hairStyle: HairStyle;
  readonly facialHair?: FacialHair;
  readonly glasses?: boolean;
  /** Clothing color for the placeholder portrait. */
  readonly clothing: string;
  /**
   * Free-text description of the face, hair, and styling. It is the core of
   * the portrait prompt, so changing it marks the portrait as stale. Leave age
   * out: the prompt derives it from the birth date and the story date.
   */
  readonly description: string;
}

/** `kind` is what `to` is to this character: `{ to: "rosa-reyes", kind: "parent" }`. */
export interface Relationship {
  readonly to: string;
  readonly kind: RelationshipKind;
}

export interface DriversLicense {
  readonly jurisdiction: string;
  readonly number: string;
  readonly class: string;
  readonly issued: IsoDate;
  readonly endorsements?: readonly string[];
  readonly restrictions?: readonly string[];
  /** AAMVA field 5: the document discriminator printed on the card. */
  readonly documentDiscriminator: string;
  readonly donor?: boolean;
  readonly veteran?: boolean;
}

export interface Passport {
  readonly issuer: string;
  readonly number: string;
  readonly issued: IsoDate;
}

export interface BirthCertificate {
  readonly number: string;
  readonly authority: string;
  readonly issued: IsoDate;
}

export interface CreditCard {
  readonly issuer: string;
  /** Fictional non-payment number, always beginning with 0000. */
  readonly number: string;
  readonly cvv: string;
  readonly issued: IsoDate;
  readonly validityYears: number;
}

export interface Signature {
  readonly font: SignatureFont;
  /** Defaults to the given and family names. */
  readonly text?: string;
}

export interface Character {
  /** Stable kebab-case ID; never reuse or rename one. */
  readonly id: string;
  readonly name: PersonName;
  readonly sex: Sex;
  readonly pronouns: string;
  readonly birthDate: IsoDate;
  readonly birthPlace: string;
  readonly appearance: Appearance;
  readonly address: PostalAddress;
  readonly phones: readonly Phone[];
  readonly emails: readonly Email[];
  readonly occupation?: Occupation;
  readonly bio: string;
  readonly signature: Signature;
  readonly relationships: readonly Relationship[];
  readonly documents: {
    readonly driversLicense?: DriversLicense;
    readonly passport?: Passport;
    readonly birthCertificate?: BirthCertificate;
    readonly creditCard?: CreditCard;
  };
}

export interface Palette {
  readonly ink: string;
  readonly primary: string;
  readonly secondary: string;
  readonly accent: string;
  readonly paper: string;
  readonly paperShade: string;
}

/** A fictional driver's license issuer. */
export interface Jurisdiction {
  readonly id: string;
  readonly name: string;
  /** Two-letter code used in addresses and on the card. */
  readonly code: string;
  readonly country: string;
  readonly agency: string;
  readonly motto: string;
  readonly minimumAge: number;
  /** Licenses expire on the holder's birthday this many years after issue. */
  readonly renewalYears: number;
  /** Anchored pattern every license number must match. */
  readonly licenseNumberPattern: string;
  readonly classes: Readonly<Record<string, string>>;
  readonly endorsements: Readonly<Record<string, string>>;
  readonly restrictions: Readonly<Record<string, string>>;
  readonly palette: Palette;
}

/** A fictional passport issuer, following ICAO Doc 9303 conventions. */
export interface PassportIssuer {
  readonly id: string;
  readonly name: string;
  /** Three-letter issuing state code. */
  readonly code: string;
  readonly nationality: string;
  readonly authority: string;
  readonly validityYears: number;
  readonly numberPattern: string;
  readonly palette: Palette;
}

/** Facts other canon text can draw on, so prose stays consistent. */
export interface CanonContext {
  readonly character: (id: string) => Character;
  /** Merged fields of any personal or shared record by ID. */
  readonly record: (id: string) => Readonly<Record<string, string>>;
}

export type NoteAttachmentRef =
  | { readonly kind: "photo"; readonly id: string }
  | { readonly kind: "generic"; readonly id: string }
  | { readonly kind: "pdf"; readonly id: string };

export interface Note {
  /** Stable kebab-case ID. The note's title is its first line. */
  readonly id: string;
  readonly text: string | ((context: CanonContext) => string);
  /** Existing device assets attached directly to the note. */
  readonly attachments?: readonly NoteAttachmentRef[];
  readonly favorite?: true;
}

/** A line a member with write access adds to a shared note, signed in as themselves. */
export interface NoteAddition {
  /** The character who writes it: via a writing group or direct user write grant. */
  readonly author: string;
  readonly text: string;
}

/** A shared note: the owner writes `text`, then each addition follows. */
export interface SharedNote extends Note {
  readonly additions: readonly NoteAddition[];
}

export type FolderAccess = "read" | "write";

/**
 * Access granted on a folder to either an organization group (`tearleads.groups`)
 * or a provisioned address-book contact (`user` character ID). Optional
 * `grantedBy` names a co-admin in `tearleads.admins` who provisions the grant
 * under their own account instead of the organization founder.
 */
export type FolderGrant =
  | {
      readonly group: string;
      readonly user?: never;
      readonly access: FolderAccess;
      readonly grantedBy?: string;
    }
  | {
      readonly user: string;
      readonly group?: never;
      readonly access: FolderAccess;
      readonly grantedBy?: string;
    };

export type CalendarColor =
  "blue" | "green" | "amber" | "red" | "purple" | "teal" | "pink" | "slate";

export type CalendarRepeat =
  "daily" | "weekdays" | "weekly" | "monthly" | "yearly";

/**
 * A date resolved relative to the day the seed runs, so the calendar's current
 * month is always populated without putting a real clock in `genesis/`.
 */
export type CalendarDateSpec =
  | { readonly kind: "offsetDays"; readonly days: number }
  | {
      readonly kind: "monthDay";
      /** Day of the month, 1..28 so every month holds it without clamping. */
      readonly day: number;
      readonly monthOffset?: number;
    }
  | {
      readonly kind: "firstWeekdayOfMonth";
      /** 0 = Sunday .. 6 = Saturday. */
      readonly weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
      readonly monthOffset?: number;
    };

export interface CalendarEvent {
  readonly title: string;
  readonly start: CalendarDateSpec;
  /** Additional days past the start date; omitted or 0 is a single-day event. */
  readonly durationDays?: number;
  readonly allDay?: boolean;
  /** 24-hour HH:MM when `allDay` is false. */
  readonly startTime?: string;
  /** 24-hour HH:MM when `allDay` is false. */
  readonly endTime?: string;
  readonly location?: string;
  readonly notes?: string;
  readonly repeat?: CalendarRepeat;
  readonly repeatInterval?: number;
  /** Relative dates excluded from a repeating event series. */
  readonly exdates?: readonly CalendarDateSpec[];
  /** Relative end date for a repeating event series. */
  readonly repeatUntil?: CalendarDateSpec;
}

/** Events a member with write access adds to a shared calendar under their own account. */
export interface CalendarAddition {
  /** The character who adds the events: via a writing group or direct user write grant. */
  readonly author: string;
  readonly events: readonly CalendarEvent[];
}

/** A shared calendar document with relative event schedules. */
export interface SharedCalendar {
  /** Stable kebab-case ID. */
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly color: CalendarColor;
  /** IANA time zone identifier, e.g. "America/Los_Angeles". */
  readonly timeZone: string;
  readonly events: readonly CalendarEvent[];
  readonly additions?: readonly CalendarAddition[];
}

/** The structured tearleads document kinds a record can be. */
export type SharedRecordKind =
  | "insurance_policy"
  | "blood_pressure"
  | "todo_list"
  | "license"
  | "eyeglass_prescription"
  | "medication";

/** What a member with write access changes in a shared record under their own account. */
export interface RecordAddition {
  /** The character who makes it: via a writing group or direct user write grant. */
  readonly author: string;
  /** Fields the member sets, by tearleads' field names. */
  readonly fields?: Readonly<Record<string, string>>;
  /** Rows the member appends, in order. */
  readonly rows?: readonly Readonly<Record<string, string>>[];
}

/** Deterministic rendered attachments for a structured record. */
export interface RecordAttachments {
  /** Render ID-1 card front/back JPEGs (`card-front`/`card-back` or `front`/`back`). */
  readonly cards?: boolean;
  /** Render pharmacy bottle label JPEG (`label` slot on `medication`). */
  readonly label?: boolean;
  /** Rendered PDF IDs attached to the record's document slot. */
  readonly pdfs?: readonly string[];
}

/** A personal structured record stored in the owner's root vault. */
export interface PersonalRecord {
  /** Stable kebab-case ID. */
  readonly id: string;
  readonly kind: SharedRecordKind;
  readonly fields: Readonly<Record<string, string>>;
  readonly rows?: readonly Readonly<Record<string, string>>[];
  readonly attachments?: RecordAttachments;
  readonly favorite?: true;
}

/**
 * A structured document in a shared or nested folder. The owner writes `fields`
 * and `rows`, then each addition follows in order, so its fields and rows have
 * several authors. `src/canon/validation/records.ts` lists each kind's fields
 * and row cells.
 */
export interface SharedRecord extends PersonalRecord {
  readonly additions: readonly RecordAddition[];
}

/** A family member's rendered identity document copied into a folder (e.g. Emergency Binder). */
export interface CharacterDocumentRef {
  readonly character: string;
  readonly kind: "drivers_license" | "passport";
}

/** A folder under the owner's root (or nested under another folder). */
export interface SharedFolder {
  readonly name: string;
  /** Optional tearleads theme icon ID (`theme:<icon-name>`). */
  readonly icon?: string;
  readonly favorite?: true;
  readonly grants: readonly FolderGrant[];
  readonly notes: readonly SharedNote[];
  /** Structured documents stored in this folder (optionally with member additions). */
  readonly records?: readonly SharedRecord[];
  /** Shared passcode entries stored inside this folder container. */
  readonly passcodes?: readonly Passcode[];
  /** Family members' rendered identity documents placed in this folder. */
  readonly characterDocuments?: readonly CharacterDocumentRef[];
  /** Household photo IDs stored inside this folder container. */
  readonly photos?: readonly string[];
  /** Seeded PDF IDs stored inside this folder container. */
  readonly pdfs?: readonly string[];
  /** Video clip IDs stored inside this folder container. */
  readonly videos?: readonly string[];
  /** Generic file IDs stored inside this folder container. */
  readonly genericFiles?: readonly string[];
  /** `.env` file IDs stored inside this folder container. */
  readonly envFiles?: readonly string[];
  /** JSON file IDs stored inside this folder container. */
  readonly jsonFiles?: readonly string[];
  /** Calendar documents stored inside this folder container. */
  readonly calendars?: readonly SharedCalendar[];
  /** Existing contact or document IDs linked into this folder (multi-folder DAG). */
  readonly linkedDocuments?: readonly string[];
  /** Primary document ID for specialized container views (e.g. ContactContainerView). */
  readonly primaryDocument?: string;
  /** Nested child folders inside this folder container. */
  readonly folders?: readonly SharedFolder[];
}

/** Soft-deleted items placed in the organization's Trash container. */
export interface DeviceTrash {
  readonly notes?: readonly Note[];
  readonly passcodes?: readonly Passcode[];
}

/** A folder a peer organization shares inbound with the device owner. */
export interface ExternalShareFolder {
  readonly name: string;
  readonly icon?: string;
  readonly access: FolderAccess;
  readonly notes: readonly Note[];
  readonly calendars?: readonly SharedCalendar[];
  readonly jsonFiles?: readonly string[];
}

/** An external peer organization sharing folders inbound with the device owner. */
export interface ExternalShare {
  /** Character ID of the peer who owns this organization. */
  readonly owner: string;
  readonly organizationName: string;
  readonly folders: readonly ExternalShareFolder[];
}

/** A password-manager entry on the owner's device. */
export interface Passcode {
  /** Stable kebab-case ID. */
  readonly id: string;
  readonly title: string;
  readonly username?: string;
  readonly password: string;
  readonly url?: string;
  readonly otp?: string;
  readonly expirationDate?: IsoDate;
  readonly notes?: string;
  readonly tags?: readonly string[];
  /** Extra named values; protected ones stay masked until revealed. */
  readonly attributes?: readonly {
    readonly name: string;
    readonly value: string;
    readonly protected?: boolean;
  }[];
}

export interface AddressBookEntry {
  readonly character: string;
  /** How the owner saved this person, e.g. "Mom". Shown instead of the name. */
  readonly nickname?: string;
  readonly labels?: readonly string[];
}

export type WalletDocument =
  "drivers_license" | "passport" | "birth_certificate" | "credit_card";

/** The owner's device: what a fresh tearleads install is seeded with. */
export interface Device {
  readonly household: Household;
  readonly owner: string;
  readonly tearleads: {
    /** A valid BIP39 phrase; the seeded identity is derived from it. */
    readonly identitySeedPhrase: string;
    /** Display name written to the owner's organization_profile document. */
    readonly organizationName?: string;
    /** Wallet document kinds pinned as favorites. */
    readonly favoriteWallet?: readonly WalletDocument[];
    /**
     * Address-book labels that become groups in the owner's organization.
     * Everyone saved with the label joins the group and the roster.
     */
    readonly groups: readonly string[];
    /**
     * Address-book character IDs promoted to organization admins (added to
     * `Admins` and the organization policy alongside the owner).
     */
    readonly admins?: readonly string[];
    /** Folders tearleads creates under the root and shares with groups or individual users. */
    readonly folders: readonly SharedFolder[];
    /** Soft-deleted items placed in the organization's Trash container. */
    readonly trash?: DeviceTrash;
    /** Peer organizations sharing folders inbound with the device owner. */
    readonly externalShares?: readonly ExternalShare[];
  };
  readonly addressBook: readonly AddressBookEntry[];
  readonly notes: readonly Note[];
  readonly passcodes: readonly Passcode[];
  readonly pdfs: readonly SeededPdf[];
  /** Personal structured records stored directly in the owner's root. */
  readonly records?: readonly PersonalRecord[];
  /** Non-PDF file documents (audio, video, generic, .env, JSON). */
  readonly files?: DeviceFiles;
  readonly wallet: readonly WalletDocument[];
}

export interface World {
  /** The story's "today". Ages and document validity are measured here. */
  readonly asOf: IsoDate;
  readonly characters: readonly Character[];
  readonly jurisdictions: readonly Jurisdiction[];
  readonly passportIssuers: readonly PassportIssuer[];
  readonly device: Device;
}

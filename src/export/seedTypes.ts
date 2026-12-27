// The seed tearleads loads into an account. Its shape is tearleads' SeedSpec
// (packages/app-domain/src/document-types/continuity/seedTypes.ts); attachment
// paths are file names beside seed.json. Contact avatars use the
// "contact-avatar" slot when the tearleads seeder writes the address book.

export interface SeedAttachment {
  readonly file: string;
  readonly mimeType: string;
  readonly slot?: string;
  /** Marks the photo the document shows as its avatar; at most one. */
  readonly avatar?: true;
}

export interface SeedContact {
  /** The canon character ID: stable across seed versions. */
  readonly id: string;
  readonly fields: {
    readonly birthday?: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly nickname?: string;
  };
  readonly avatar?: SeedAttachment;
  /** Additional gallery photos stored in the repeatable `contact-photos` slot. */
  readonly photos?: readonly SeedAttachment[];
  /** Contact rows, such as `recordType: "postalAddress"` entries. */
  readonly rows?: readonly Readonly<Record<string, string>>[];
}

export interface SeedNote {
  /** Optional stable symbolic ID for multi-folder linking and favorites. */
  readonly id?: string;
  readonly text: string;
  readonly attachments?: readonly SeedAttachment[];
  readonly favorite?: true;
}

export interface SeedFile {
  /** Optional stable symbolic ID for multi-folder linking and primary documents. */
  readonly id?: string;
  readonly kind: string;
  readonly fields: Readonly<Record<string, string>>;
  readonly attachments: readonly SeedAttachment[];
  readonly rows?: readonly Readonly<Record<string, string>>[];
  /** Plain-text body for text-backed kinds such as `json_file`. */
  readonly text?: string;
  readonly favorite?: true;
}

/** An organization group; `members` are contact IDs, who join the roster. */
export interface SeedGroup {
  readonly name: string;
  readonly members: readonly string[];
}

/** A line a member with write access adds to a folder note under their own account. */
export interface SeedNoteAddition {
  /** The member's contact ID. */
  readonly author: string;
  readonly text: string;
}

/** A folder note: the owner writes `text`, then each addition follows. */
export interface SeedFolderNote {
  readonly id?: string;
  readonly text: string;
  readonly additions: readonly SeedNoteAddition[];
  readonly attachments?: readonly SeedAttachment[];
  readonly favorite?: true;
}

/** What a member with write access changes in a folder file under their own account. */
export interface SeedFileAddition {
  /** The member's contact ID. */
  readonly author: string;
  /** Structured fields the member sets. */
  readonly fields?: Readonly<Record<string, string>>;
  /** Rows the member appends, in order. */
  readonly rows?: readonly Readonly<Record<string, string>>[];
}

/** A folder file: the owner writes it, then each addition follows. */
export interface SeedFolderFile extends SeedFile {
  readonly additions?: readonly SeedFileAddition[];
}

/**
 * Access granted on a folder to either a group (by name) or an individual user
 * (by contact ID). Optional `grantedBy` names a co-admin in `spec.admins` who
 * provisions the grant under their own account.
 */
export type SeedFolderGrant =
  | {
      readonly group: string;
      readonly user?: never;
      readonly access: "read" | "write";
      readonly grantedBy?: string;
    }
  | {
      readonly user: string;
      readonly group?: never;
      readonly access: "read" | "write";
      readonly grantedBy?: string;
    };

export type SeedCalendarDateSpec =
  | { readonly kind: "offsetDays"; readonly days: number }
  | {
      readonly kind: "monthDay";
      readonly day: number;
      readonly monthOffset?: number;
    }
  | {
      readonly kind: "firstWeekdayOfMonth";
      readonly weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
      readonly monthOffset?: number;
    };

export interface SeedCalendarEvent {
  readonly title: string;
  readonly start: SeedCalendarDateSpec;
  readonly durationDays?: number;
  readonly allDay?: boolean;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly location?: string;
  readonly notes?: string;
  readonly repeat?: "daily" | "weekdays" | "weekly" | "monthly" | "yearly";
  readonly repeatInterval?: number;
  readonly exdates?: readonly SeedCalendarDateSpec[];
  readonly repeatUntil?: SeedCalendarDateSpec;
}

/** Events a member with write access adds to a shared calendar under their own account. */
export interface SeedCalendarAddition {
  readonly author: string;
  readonly events: readonly SeedCalendarEvent[];
}

export interface SeedCalendar {
  readonly name: string;
  readonly description?: string;
  readonly color:
    | "blue"
    | "green"
    | "amber"
    | "red"
    | "purple"
    | "teal"
    | "pink"
    | "slate";
  readonly timeZone: string;
  readonly events: readonly SeedCalendarEvent[];
  readonly additions?: readonly SeedCalendarAddition[];
}

/** A folder under the owner's root (or nested under another folder). */
export interface SeedFolder {
  readonly name: string;
  readonly icon?: string;
  readonly favorite?: true;
  readonly grants: readonly SeedFolderGrant[];
  readonly notes: readonly SeedFolderNote[];
  readonly files?: readonly SeedFolderFile[];
  readonly calendars?: readonly SeedCalendar[];
  readonly linkedDocuments?: readonly string[];
  readonly primaryDocument?: string;
  readonly folders?: readonly SeedFolder[];
}

/** Soft-deleted documents placed in the organization's Trash system container. */
export interface SeedTrash {
  readonly notes?: readonly SeedNote[];
  readonly files?: readonly SeedFile[];
}

/** A folder shared inbound by an external peer organization. */
export interface SeedExternalShareFolder {
  readonly name: string;
  readonly icon?: string;
  readonly access: "read" | "write";
  readonly notes: readonly SeedNote[];
  readonly files?: readonly SeedFile[];
  readonly calendars?: readonly SeedCalendar[];
}

/** A peer organization sharing folders inbound with the seeded owner. */
export interface SeedExternalShare {
  /** Contact ID of the peer who owns the external organization. */
  readonly owner: string;
  readonly organizationName: string;
  readonly folders: readonly SeedExternalShareFolder[];
}

export interface SeedSpec {
  readonly schemaVersion: 10;
  readonly identitySeedPhrase: string;
  readonly organizationName?: string;
  readonly owner?: SeedContact;
  readonly contacts: readonly SeedContact[];
  readonly notes: readonly SeedNote[];
  readonly files: readonly SeedFile[];
  readonly groups: readonly SeedGroup[];
  /** Contact IDs promoted to organization admins alongside the owner (`--roster`). */
  readonly admins?: readonly string[];
  readonly folders: readonly SeedFolder[];
  readonly trash?: SeedTrash;
  readonly externalShares?: readonly SeedExternalShare[];
}

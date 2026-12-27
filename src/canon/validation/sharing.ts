import { isIsoDate } from "../dates";
import { allFolders, characterDocumentId } from "../derive";
import { ATTACHED_PDF_KINDS } from "../pdfTypes";
import type {
  CalendarColor,
  CalendarDateSpec,
  CalendarEvent,
  CalendarRepeat,
  FolderAccess,
  Passcode,
  SharedCalendar,
  SharedFolder,
  World,
} from "../types";
import { duplicates } from "./identifiers";
import { checkFolderRecords } from "./records";
import {
  checkExternalShares,
  checkFolderCharacterDocuments,
  checkFolderIcon,
  checkFolderLinksAndPrimary,
  checkTrash,
  checkUniqueLinkableIds,
  collectLinkableDocumentIds,
} from "./v9Features";

const FOLDER_ACCESS: readonly FolderAccess[] = ["read", "write"];
const CALENDAR_COLORS: ReadonlySet<string> = new Set<CalendarColor>([
  "blue",
  "green",
  "amber",
  "red",
  "purple",
  "teal",
  "pink",
  "slate",
]);
const CALENDAR_REPEATS: ReadonlySet<string> = new Set<CalendarRepeat>([
  "daily",
  "weekdays",
  "weekly",
  "monthly",
  "yearly",
]);
const CLOCK_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function checkDateSpec(where: string, spec: CalendarDateSpec): string[] {
  switch (spec.kind) {
    case "offsetDays":
      return Number.isInteger(spec.days) &&
        spec.days >= -365 &&
        spec.days <= 365
        ? []
        : [`${where} has an invalid offsetDays value ${spec.days}`];
    case "monthDay": {
      const problems: string[] = [];
      if (!Number.isInteger(spec.day) || spec.day < 1 || spec.day > 28) {
        problems.push(`${where} monthDay must be an integer between 1 and 28`);
      }
      if (
        spec.monthOffset !== undefined &&
        (!Number.isInteger(spec.monthOffset) ||
          spec.monthOffset < -12 ||
          spec.monthOffset > 12)
      ) {
        problems.push(`${where} has an invalid monthOffset`);
      }
      return problems;
    }
    case "firstWeekdayOfMonth": {
      const problems: string[] = [];
      if (
        !Number.isInteger(spec.weekday) ||
        spec.weekday < 0 ||
        spec.weekday > 6
      ) {
        problems.push(`${where} weekday must be an integer between 0 and 6`);
      }
      if (
        spec.monthOffset !== undefined &&
        (!Number.isInteger(spec.monthOffset) ||
          spec.monthOffset < -12 ||
          spec.monthOffset > 12)
      ) {
        problems.push(`${where} has an invalid monthOffset`);
      }
      return problems;
    }
  }
}

function checkEventTiming(
  where: string,
  event: CalendarEvent,
  duration: number,
): string[] {
  const problems: string[] = [];
  const allDay = event.allDay ?? !event.startTime;
  if (allDay) {
    if (event.startTime || event.endTime) {
      problems.push(`${where} is allDay and must not set startTime or endTime`);
    }
    return problems;
  }
  if (!event.startTime || !CLOCK_TIME_PATTERN.test(event.startTime)) {
    problems.push(`${where} needs a 24-hour HH:MM startTime`);
  }
  if (event.endTime !== undefined && !CLOCK_TIME_PATTERN.test(event.endTime)) {
    problems.push(`${where} has an invalid endTime ${event.endTime}`);
  }
  if (
    duration === 0 &&
    event.startTime &&
    event.endTime &&
    event.endTime < event.startTime
  ) {
    problems.push(`${where} endTime precedes startTime`);
  }
  return problems;
}

function checkEventExdatesAndUntil(
  where: string,
  event: CalendarEvent,
): string[] {
  const problems: string[] = [];
  if (event.exdates !== undefined) {
    if (!event.repeat) {
      problems.push(`${where} sets exdates without repeat`);
    } else if (event.exdates.length === 0) {
      problems.push(`${where} lists no exdates; leave exdates out`);
    } else {
      for (const exdate of event.exdates) {
        problems.push(...checkDateSpec(`${where} exdate`, exdate));
      }
    }
  }
  if (event.repeatUntil !== undefined) {
    if (!event.repeat) {
      problems.push(`${where} sets repeatUntil without repeat`);
    } else {
      problems.push(
        ...checkDateSpec(`${where} repeatUntil`, event.repeatUntil),
      );
    }
  }
  return problems;
}

function checkEventRepeat(where: string, event: CalendarEvent): string[] {
  const problems: string[] = [];
  if (event.repeat !== undefined && !CALENDAR_REPEATS.has(event.repeat)) {
    problems.push(`${where} has an unknown repeat ${event.repeat}`);
  }
  if (event.repeatInterval !== undefined) {
    if (!event.repeat) {
      problems.push(`${where} sets repeatInterval without repeat`);
    } else if (
      !Number.isInteger(event.repeatInterval) ||
      event.repeatInterval < 1 ||
      event.repeatInterval > 999
    ) {
      problems.push(`${where} has an invalid repeatInterval`);
    }
  }
  return [...problems, ...checkEventExdatesAndUntil(where, event)];
}

function checkCalendarEvent(
  calendarId: string,
  event: CalendarEvent,
  index: number,
): string[] {
  const problems: string[] = [];
  const where = `calendar ${calendarId} event ${index}`;
  if (!event.title.trim()) problems.push(`${where} has no title`);
  problems.push(...checkDateSpec(where, event.start));
  const duration = event.durationDays ?? 0;
  if (!Number.isInteger(duration) || duration < 0 || duration > 31) {
    problems.push(`${where} has an invalid durationDays ${duration}`);
  }
  problems.push(
    ...checkEventTiming(where, event, duration),
    ...checkEventRepeat(where, event),
  );
  return problems;
}

function checkCalendar(
  where: string,
  calendar: SharedCalendar,
  writers: ReadonlySet<string>,
): string[] {
  const problems: string[] = [];
  const label = `${where} calendar ${calendar.id}`;
  if (!calendar.name.trim()) problems.push(`${label} has no name`);
  if (blank(calendar.description))
    problems.push(`${label} has a blank description`);
  if (!CALENDAR_COLORS.has(calendar.color)) {
    problems.push(`${label} has an unknown color ${calendar.color}`);
  }
  if (!calendar.timeZone.trim() || !isValidTimeZone(calendar.timeZone)) {
    problems.push(`${label} has an invalid timeZone ${calendar.timeZone}`);
  }
  if (calendar.events.length === 0) {
    problems.push(`${label} needs at least one event`);
  }
  problems.push(
    ...calendar.events.flatMap((event, index) =>
      checkCalendarEvent(calendar.id, event, index),
    ),
  );
  for (const addition of calendar.additions ?? []) {
    if (!writers.has(addition.author)) {
      problems.push(`${label}: ${addition.author} cannot write in ${where}`);
    }
    if (addition.events.length === 0) {
      problems.push(`${label} addition by ${addition.author} adds no events`);
    }
    problems.push(
      ...addition.events.flatMap((event, index) =>
        checkCalendarEvent(
          `${calendar.id} addition by ${addition.author}`,
          event,
          index,
        ),
      ),
    );
  }
  return problems;
}

// RFC 2606 reserves these names, as for canon email addresses.
const RESERVED_HOST =
  /^(?:(?:[a-z0-9-]+\.)+(?:example|test)|(?:[a-z0-9-]+\.)*example\.(?:com|net|org))$/;

/** An https URL on a reserved domain, so no real site is named. */
function fictionalUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && RESERVED_HOST.test(url.hostname);
}

function blank(value: string | undefined): boolean {
  return value !== undefined && value.trim() === "";
}

function checkPasscodeSecretsAndExpiry(
  where: string,
  passcode: Passcode,
  asOf: string,
): string[] {
  const problems: string[] = [];
  if (passcode.url !== undefined && !fictionalUrl(passcode.url)) {
    problems.push(
      `${where} URL ${passcode.url} must be https on a reserved example domain`,
    );
  }
  if (
    passcode.otp !== undefined &&
    (!passcode.otp.startsWith("otpauth://totp/") || !URL.canParse(passcode.otp))
  ) {
    problems.push(`${where} otp must be a valid otpauth://totp/ URI`);
  }
  if (passcode.expirationDate !== undefined) {
    if (!isIsoDate(passcode.expirationDate)) {
      problems.push(
        `${where} expirationDate ${passcode.expirationDate} is not a calendar date`,
      );
    } else if (passcode.expirationDate <= asOf) {
      problems.push(
        `${where} expirationDate ${passcode.expirationDate} is not after story date`,
      );
    }
  }
  return problems;
}

function checkPasscodeTagsAndAttributes(
  where: string,
  passcode: Passcode,
): string[] {
  const problems: string[] = [];
  // tearleads stores tags as one comma-separated field, left out when blank.
  if (passcode.tags?.length === 0) {
    problems.push(`${where} lists no tags; leave tags out instead`);
  }
  for (const tag of passcode.tags ?? []) {
    if (!tag.trim() || tag.includes(",")) {
      problems.push(`${where} tag "${tag}" must be a non-empty word`);
    }
  }
  const attributes = passcode.attributes ?? [];
  for (const attribute of attributes) {
    if (!attribute.name.trim() || !attribute.value.trim()) {
      problems.push(`${where} has an attribute without a name or value`);
    }
  }
  problems.push(
    ...duplicates(attributes.map((attribute) => attribute.name)).map(
      (name) => `${where} lists the attribute ${name} more than once`,
    ),
  );
  return problems;
}

function checkPasscode(passcode: Passcode, asOf: string): string[] {
  const problems: string[] = [];
  const where = `passcode ${passcode.id}`;
  if (!passcode.title.trim()) problems.push(`${where} has no title`);
  if (!passcode.password.trim()) problems.push(`${where} has no password`);
  for (const [field, value] of [
    ["username", passcode.username],
    ["url", passcode.url],
    ["otp", passcode.otp],
    ["notes", passcode.notes],
  ] as const) {
    if (blank(value)) problems.push(`${where} has a blank ${field}`);
  }
  return [
    ...problems,
    ...checkPasscodeSecretsAndExpiry(where, passcode, asOf),
    ...checkPasscodeTagsAndAttributes(where, passcode),
  ];
}

export function checkPasscodes(world: World): string[] {
  const passcodes = [
    ...world.device.passcodes,
    ...allFolders(world.device.tearleads.folders).flatMap(
      (folder) => folder.passcodes ?? [],
    ),
    ...(world.device.tearleads.trash?.passcodes ?? []),
  ];
  return [
    ...passcodes.flatMap((passcode) => checkPasscode(passcode, world.asOf)),
    // tearleads' screenshot run finds each passcode by its title.
    ...duplicates(passcodes.map((passcode) => passcode.title)).map(
      (title) => `the passcode title ${title} is used more than once`,
    ),
  ];
}

/** Who may add to a folder's notes and records: direct or inherited writers. */
function folderWriters(
  world: World,
  folder: SharedFolder,
  inherited: ReadonlySet<string>,
): Set<string> {
  const writingGroups = new Set<string>();
  const writingUsers = new Set<string>();
  for (const grant of folder.grants) {
    if (grant.access !== "write") continue;
    if ("group" in grant && typeof grant.group === "string") {
      writingGroups.add(grant.group);
    } else if ("user" in grant && typeof grant.user === "string") {
      writingUsers.add(grant.user);
    }
  }
  return new Set([
    ...inherited,
    ...writingUsers,
    ...world.device.addressBook
      .filter((entry) =>
        entry.labels?.some((label) => writingGroups.has(label)),
      )
      .map((entry) => entry.character),
  ]);
}

function checkFolderRefList(
  where: string,
  unknownNoun: string,
  ids: readonly string[] | undefined,
  known: ReadonlySet<string>,
  duplicateNoun = unknownNoun,
): string[] {
  return [
    ...(ids ?? [])
      .filter((id) => !known.has(id))
      .map((id) => `${where} references unknown ${unknownNoun} ${id}`),
    ...duplicates(ids ?? []).map(
      (id) => `${where} lists ${duplicateNoun} ${id} more than once`,
    ),
  ];
}

function checkFolderPdfs(world: World, folder: SharedFolder): string[] {
  const where = `folder ${folder.name}`;
  const standalonePdfs = new Set(
    world.device.pdfs
      .filter((pdf) => !ATTACHED_PDF_KINDS.has(pdf.kind))
      .map((pdf) => pdf.id),
  );
  return checkFolderRefList(where, "pdf", folder.pdfs, standalonePdfs);
}

function checkFolderGrantSubject(
  where: string,
  grant: SharedFolder["grants"][number],
  owner: string,
  groups: ReadonlySet<string>,
  contacts: ReadonlySet<string>,
  provisionedMembers: ReadonlySet<string>,
  grantedGroups: string[],
  grantedUsers: string[],
): string[] {
  const { group: rawGroup, user: rawUser } = grant as {
    readonly group?: unknown;
    readonly user?: unknown;
  };
  const hasGroup = rawGroup !== undefined;
  const hasUser = rawUser !== undefined;
  if (hasGroup === hasUser) {
    return [`${where} grant must specify exactly one of group or user`];
  }
  if (hasGroup) {
    const group = String(rawGroup);
    grantedGroups.push(group);
    return groups.has(group)
      ? []
      : [`${where} grants ${group}, which is not a group`];
  }
  const user = String(rawUser);
  grantedUsers.push(user);
  if (user === owner) {
    return [`${where} cannot grant access to the owner ${user}`];
  }
  if (!contacts.has(user)) {
    return [`${where} grants ${user}, which is not a contact`];
  }
  return provisionedMembers.has(user)
    ? []
    : [`${where} grants ${user}, who must belong to a tearleads group`];
}

function checkFolderGrants(
  world: World,
  folder: SharedFolder,
  where: string,
): string[] {
  const problems: string[] = [];
  const groups = new Set(world.device.tearleads.groups);
  const admins = new Set(world.device.tearleads.admins ?? []);
  const contacts = new Set(
    world.device.addressBook.map((entry) => entry.character),
  );
  const provisionedMembers = new Set(
    world.device.addressBook
      .filter((entry) => entry.labels?.some((label) => groups.has(label)))
      .map((entry) => entry.character),
  );
  const grantedGroups: string[] = [];
  const grantedUsers: string[] = [];
  for (const grant of folder.grants) {
    problems.push(
      ...checkFolderGrantSubject(
        where,
        grant,
        world.device.owner,
        groups,
        contacts,
        provisionedMembers,
        grantedGroups,
        grantedUsers,
      ),
    );
    if (!FOLDER_ACCESS.includes(grant.access)) {
      problems.push(`${where} grants unknown access ${grant.access}`);
    }
    if (grant.grantedBy !== undefined && !admins.has(grant.grantedBy)) {
      problems.push(
        `${where} grantedBy ${grant.grantedBy} is not in tearleads.admins`,
      );
    }
  }
  problems.push(
    ...duplicates(grantedGroups).map(
      (group) => `${where} grants ${group} more than once`,
    ),
    ...duplicates(grantedUsers).map(
      (user) => `${where} grants user ${user} more than once`,
    ),
  );
  return problems;
}

function checkFolder(
  world: World,
  folder: SharedFolder,
  inheritedWriters: ReadonlySet<string>,
  linkableIds: ReadonlySet<string>,
): string[] {
  const problems: string[] = [];
  const where = `folder ${folder.name}`;
  problems.push(
    ...checkFolderIcon(where, folder.icon),
    ...checkFolderGrants(world, folder, where),
  );
  const writers = folderWriters(world, folder, inheritedWriters);
  for (const note of folder.notes) {
    for (const addition of note.additions) {
      if (!writers.has(addition.author)) {
        problems.push(
          `note ${note.id}: ${addition.author} cannot write in ${folder.name}`,
        );
      }
      if (!addition.text.trim()) {
        problems.push(`note ${note.id} has an empty addition`);
      }
    }
  }
  const photoIds = new Set(
    world.device.household.photos.map((photo) => photo.id),
  );
  const videoIds = new Set(
    (world.device.files?.videos ?? []).map((item) => item.id),
  );
  const genericIds = new Set(
    (world.device.files?.generic ?? []).map((item) => item.id),
  );
  const envIds = new Set(
    (world.device.files?.env ?? []).map((item) => item.id),
  );
  const jsonIds = new Set(
    (world.device.files?.json ?? []).map((item) => item.id),
  );
  const calendars = folder.calendars ?? [];
  const children = folder.folders ?? [];
  problems.push(
    ...checkFolderRefList(
      where,
      "household photo",
      folder.photos,
      photoIds,
      "photo",
    ),
    ...checkFolderPdfs(world, folder),
    ...checkFolderRefList(where, "video", folder.videos, videoIds),
    ...checkFolderRefList(
      where,
      "generic file",
      folder.genericFiles,
      genericIds,
    ),
    ...checkFolderRefList(where, "env file", folder.envFiles, envIds),
    ...checkFolderRefList(where, "json file", folder.jsonFiles, jsonIds),
    ...checkFolderCharacterDocuments(world, folder),
    ...checkFolderLinksAndPrimary(folder, linkableIds),
    ...calendars.flatMap((calendar) => checkCalendar(where, calendar, writers)),
    ...duplicates(calendars.map((calendar) => calendar.name)).map(
      (name) => `${where} lists calendar ${name} more than once`,
    ),
    ...checkFolderRecords(world, folder, writers, world.asOf),
    ...checkFolderLevel(world, children, writers, linkableIds),
  );
  return problems;
}

function checkFolderLevel(
  world: World,
  folders: readonly SharedFolder[],
  inheritedWriters: ReadonlySet<string>,
  linkableIds: ReadonlySet<string>,
): string[] {
  return [
    ...folders
      .filter((folder) => !folder.name.trim() || folder.name.includes("/"))
      .map((folder) => `folder name "${folder.name}" is not a plain name`),
    ...duplicates(folders.map((folder) => folder.name)).map(
      (name) => `the folder ${name} is listed more than once`,
    ),
    ...folders.flatMap((folder) =>
      checkFolder(world, folder, inheritedWriters, linkableIds),
    ),
  ];
}

export function checkFolders(world: World): string[] {
  const rootFolders = world.device.tearleads.folders;
  const flat = allFolders(rootFolders);
  const linkableIds = collectLinkableDocumentIds(world);
  return [
    ...duplicates(flat.flatMap((folder) => folder.photos ?? [])).map(
      (photoId) => `photo ${photoId} is placed in more than one folder`,
    ),
    ...duplicates(flat.flatMap((folder) => folder.pdfs ?? [])).map(
      (pdfId) => `pdf ${pdfId} is placed in more than one folder`,
    ),
    ...duplicates(flat.flatMap((folder) => folder.videos ?? [])).map(
      (videoId) => `video ${videoId} is placed in more than one folder`,
    ),
    ...duplicates(flat.flatMap((folder) => folder.genericFiles ?? [])).map(
      (id) => `generic file ${id} is placed in more than one folder`,
    ),
    ...duplicates(flat.flatMap((folder) => folder.envFiles ?? [])).map(
      (id) => `env file ${id} is placed in more than one folder`,
    ),
    ...duplicates(flat.flatMap((folder) => folder.jsonFiles ?? [])).map(
      (id) => `json file ${id} is placed in more than one folder`,
    ),
    ...duplicates(
      flat.flatMap((folder) =>
        (folder.characterDocuments ?? []).map(characterDocumentId),
      ),
    ).map((id) => `characterDocument ${id} is placed in more than one folder`),
    ...duplicates([
      ...(world.device.records ?? []).map((record) => record.id),
      ...flat.flatMap((folder) =>
        (folder.records ?? []).map((record) => record.id),
      ),
    ]).map((id) => `record ID "${id}" is used more than once`),
    ...checkFolderLevel(world, rootFolders, new Set(), linkableIds),
    ...checkUniqueLinkableIds(world),
    ...checkTrash(world),
    ...checkExternalShares(world, checkCalendar),
  ];
}

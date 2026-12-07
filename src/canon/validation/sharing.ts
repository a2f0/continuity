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

function checkEventRepeat(where: string, event: CalendarEvent): string[] {
  const problems: string[] = [];
  if (event.repeat !== undefined && !CALENDAR_REPEATS.has(event.repeat)) {
    problems.push(`${where} has an unknown repeat ${event.repeat}`);
  }
  if (event.repeatInterval === undefined) return problems;
  if (!event.repeat) {
    problems.push(`${where} sets repeatInterval without repeat`);
  } else if (
    !Number.isInteger(event.repeatInterval) ||
    event.repeatInterval < 1 ||
    event.repeatInterval > 999
  ) {
    problems.push(`${where} has an invalid repeatInterval`);
  }
  return problems;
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

function checkCalendar(where: string, calendar: SharedCalendar): string[] {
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

function checkPasscode(passcode: Passcode): string[] {
  const problems: string[] = [];
  const where = `passcode ${passcode.id}`;
  if (!passcode.title.trim()) problems.push(`${where} has no title`);
  if (!passcode.password.trim()) problems.push(`${where} has no password`);
  for (const [field, value] of [
    ["username", passcode.username],
    ["url", passcode.url],
    ["notes", passcode.notes],
  ] as const) {
    if (blank(value)) problems.push(`${where} has a blank ${field}`);
  }
  if (passcode.url !== undefined && !fictionalUrl(passcode.url)) {
    problems.push(
      `${where} URL ${passcode.url} must be https on a reserved example domain`,
    );
  }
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

export function checkPasscodes(world: World): string[] {
  const { passcodes } = world.device;
  return [
    ...passcodes.flatMap(checkPasscode),
    // tearleads' screenshot run finds each passcode by its title.
    ...duplicates(passcodes.map((passcode) => passcode.title)).map(
      (title) => `the passcode title ${title} is used more than once`,
    ),
  ];
}

/** Who may add to a folder's notes and records: members of groups that can write. */
function folderWriters(world: World, folder: SharedFolder): Set<string> {
  const groups = new Set(
    folder.grants
      .filter((grant) => grant.access === "write")
      .map((grant) => grant.group),
  );
  return new Set(
    world.device.addressBook
      .filter((entry) => entry.labels?.some((label) => groups.has(label)))
      .map((entry) => entry.character),
  );
}

function checkFolderPdfs(world: World, folder: SharedFolder): string[] {
  const where = `folder ${folder.name}`;
  const pdfIds = new Set(world.device.pdfs.map((pdf) => pdf.id));
  return [
    ...(folder.pdfs ?? [])
      .filter((pdfId) => !pdfIds.has(pdfId))
      .map((pdfId) => `${where} references unknown pdf ${pdfId}`),
    ...duplicates(folder.pdfs ?? []).map(
      (pdfId) => `${where} lists pdf ${pdfId} more than once`,
    ),
  ];
}

function checkFolder(world: World, folder: SharedFolder): string[] {
  const problems: string[] = [];
  const where = `folder ${folder.name}`;
  const groups = new Set(world.device.tearleads.groups);
  for (const grant of folder.grants) {
    if (!groups.has(grant.group)) {
      problems.push(`${where} grants ${grant.group}, which is not a group`);
    }
    if (!FOLDER_ACCESS.includes(grant.access)) {
      problems.push(`${where} grants unknown access ${grant.access}`);
    }
  }
  problems.push(
    ...duplicates(folder.grants.map((grant) => grant.group)).map(
      (group) => `${where} grants ${group} more than once`,
    ),
  );
  const writers = folderWriters(world, folder);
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
  for (const photoId of folder.photos ?? []) {
    if (!photoIds.has(photoId)) {
      problems.push(`${where} references unknown household photo ${photoId}`);
    }
  }
  problems.push(
    ...duplicates(folder.photos ?? []).map(
      (photoId) => `${where} lists photo ${photoId} more than once`,
    ),
  );
  const calendars = folder.calendars ?? [];
  problems.push(
    ...checkFolderPdfs(world, folder),
    ...calendars.flatMap((calendar) => checkCalendar(where, calendar)),
    ...duplicates(calendars.map((calendar) => calendar.name)).map(
      (name) => `${where} lists calendar ${name} more than once`,
    ),
    ...checkFolderRecords(folder, writers, world.asOf),
  );
  return problems;
}

export function checkFolders(world: World): string[] {
  const { folders } = world.device.tearleads;
  const allFolderPhotos = folders.flatMap((folder) => folder.photos ?? []);
  const allFolderPdfs = folders.flatMap((folder) => folder.pdfs ?? []);
  return [
    ...folders
      .filter((folder) => !folder.name.trim() || folder.name.includes("/"))
      .map((folder) => `folder name "${folder.name}" is not a plain name`),
    ...duplicates(folders.map((folder) => folder.name)).map(
      (name) => `the folder ${name} is listed more than once`,
    ),
    ...duplicates(allFolderPhotos).map(
      (photoId) => `photo ${photoId} is placed in more than one folder`,
    ),
    ...duplicates(allFolderPdfs).map(
      (pdfId) => `pdf ${pdfId} is placed in more than one folder`,
    ),
    ...duplicates(
      folders.flatMap((folder) =>
        (folder.records ?? []).map((record) => record.id),
      ),
    ).map((id) => `record ID "${id}" is used more than once`),
    ...folders.flatMap((folder) => checkFolder(world, folder)),
  ];
}

import {
  allFolders,
  characterDocumentId,
  findCharacter,
  resolveNoteText,
} from "../derive";
import { ATTACHED_PDF_KINDS } from "../pdfTypes";
import type {
  ExternalShareFolder,
  FolderAccess,
  Note,
  SharedCalendar,
  SharedFolder,
  World,
} from "../types";
import { duplicates } from "./identifiers";

// Mirrors `ICON_NAMES` in tearleads' `packages/app/src/components/icons/iconNames.ts`.
const THEME_ICON_NAMES: ReadonlySet<string> = new Set([
  "address-book",
  "app-window",
  "archive",
  "arrow-down",
  "arrow-left",
  "arrow-square-out",
  "arrow-up",
  "arrows-clockwise",
  "arrows-in-simple",
  "arrows-out",
  "arrows-out-cardinal",
  "arrows-out-simple",
  "book-open-user",
  "brackets-curly",
  "broom",
  "building-office",
  "buildings",
  "calendar",
  "car",
  "caret-down",
  "caret-left",
  "caret-right",
  "carrot",
  "certificate",
  "chart-bar",
  "chart-pie-slice",
  "check",
  "check-circle",
  "clipboard",
  "clipboard-text",
  "clock-counter-clockwise",
  "cloud-arrow-down",
  "cloud-check",
  "corners-out",
  "credit-card",
  "device-tablet",
  "devices",
  "dots-three-vertical",
  "download-simple",
  "eye",
  "eye-slash",
  "eyeglasses",
  "file",
  "file-archive",
  "file-arrow-up",
  "file-audio",
  "file-code",
  "file-csv",
  "file-doc",
  "file-pdf",
  "file-plus",
  "file-ppt",
  "file-text",
  "file-video",
  "file-xls",
  "folder",
  "folder-open",
  "folder-plus",
  "folder-user",
  "gear-six",
  "hard-drive",
  "hard-drives",
  "heartbeat",
  "identification-card",
  "image",
  "info",
  "key",
  "keyboard",
  "layout",
  "link-break",
  "link-simple",
  "list",
  "list-checks",
  "list-magnifying-glass",
  "lock",
  "lock-open",
  "magnifying-glass",
  "magnifying-glass-minus",
  "magnifying-glass-plus",
  "minus",
  "monitor",
  "note",
  "note-pencil",
  "password",
  "pause",
  "pencil-simple",
  "pill",
  "play",
  "plus",
  "printer",
  "prohibit",
  "push-pin",
  "qr-code",
  "rows",
  "seal-check",
  "shield-check",
  "sidebar-simple",
  "sign-in",
  "sign-out",
  "skip-back",
  "skip-forward",
  "sliders-horizontal",
  "squares-four",
  "stack",
  "star",
  "theme-invert",
  "trash",
  "trash-simple",
  "upload-simple",
  "user",
  "user-check",
  "user-focus",
  "user-minus",
  "user-plus",
  "users",
  "users-three",
  "warning",
  "warning-circle",
  "washing-machine",
  "webhooks-logo",
  "wifi-high",
  "wifi-slash",
  "wrench",
  "x",
]);

const FOLDER_ACCESS: readonly FolderAccess[] = ["read", "write"];

export function checkFolderIcon(
  where: string,
  icon: string | undefined,
): string[] {
  if (icon === undefined) return [];
  if (!icon.startsWith("theme:")) {
    return [`${where} icon ${icon} must start with "theme:"`];
  }
  const slug = icon.slice("theme:".length);
  return THEME_ICON_NAMES.has(slug)
    ? []
    : [`${where} icon ${icon} is not a known tearleads icon`];
}

export function checkNoteEntry(world: World, note: Note): string[] {
  const attachmentProblems = checkNoteAttachments(world, note);
  try {
    return [
      ...(resolveNoteText(world, note).trim()
        ? []
        : [`note ${note.id} is empty`]),
      ...attachmentProblems,
    ];
  } catch (error) {
    return [
      `note ${note.id}: ${error instanceof Error ? error.message : String(error)}`,
      ...attachmentProblems,
    ];
  }
}

function checkNoteAttachments(world: World, note: Note): string[] {
  const { attachments } = note;
  if (attachments === undefined) return [];
  const where = `note ${note.id}`;
  if (attachments.length === 0) {
    return [`${where}: attachments is empty; leave it out`];
  }
  const photoIds = new Set(world.device.household.photos.map((p) => p.id));
  const genericIds = new Set(
    (world.device.files?.generic ?? []).map((g) => g.id),
  );
  const pdfIds = new Set(
    world.device.pdfs
      .filter((pdf) => !ATTACHED_PDF_KINDS.has(pdf.kind))
      .map((pdf) => pdf.id),
  );
  const problems: string[] = [];
  const seen: string[] = [];
  for (const ref of attachments) {
    seen.push(`${ref.kind}:${ref.id}`);
    const known =
      ref.kind === "photo"
        ? photoIds
        : ref.kind === "generic"
          ? genericIds
          : pdfIds;
    if (!known.has(ref.id)) {
      problems.push(`${where}: unknown ${ref.kind} attachment ${ref.id}`);
    }
  }
  problems.push(
    ...duplicates(seen).map((key) => `${where}: duplicate attachment ${key}`),
  );
  return problems;
}

function linkableIdsByKind(world: World): readonly ReadonlySet<string>[] {
  const { device } = world;
  const folders = allFolders(device.tearleads.folders);
  const externalJsonIds = new Set(
    (device.tearleads.externalShares ?? []).flatMap((share) =>
      share.folders.flatMap((folder) => folder.jsonFiles ?? []),
    ),
  );
  return [
    new Set(device.addressBook.map((entry) => entry.character)),
    new Set(
      device.wallet.map((kind) =>
        characterDocumentId({ character: device.owner, kind }),
      ),
    ),
    new Set([
      ...device.notes.map((note) => note.id),
      ...folders.flatMap((folder) => folder.notes.map((note) => note.id)),
    ]),
    new Set([
      ...(device.records ?? []).map((record) => record.id),
      ...folders.flatMap((folder) =>
        (folder.records ?? []).map((record) => record.id),
      ),
    ]),
    new Set([
      ...device.passcodes.map((passcode) => passcode.id),
      ...folders.flatMap((folder) =>
        (folder.passcodes ?? []).map((passcode) => passcode.id),
      ),
    ]),
    new Set(
      folders.flatMap((folder) =>
        (folder.characterDocuments ?? []).map(characterDocumentId),
      ),
    ),
    new Set(device.household.photos.map((photo) => photo.id)),
    new Set(device.household.equipment.map((item) => item.id)),
    new Set((device.household.vehicles ?? []).map((vehicle) => vehicle.id)),
    new Set(
      device.pdfs
        .filter((pdf) => !ATTACHED_PDF_KINDS.has(pdf.kind))
        .map((pdf) => pdf.id),
    ),
    new Set((device.files?.audio ?? []).map((item) => item.id)),
    new Set((device.files?.videos ?? []).map((item) => item.id)),
    new Set((device.files?.generic ?? []).map((item) => item.id)),
    new Set((device.files?.env ?? []).map((item) => item.id)),
    new Set(
      (device.files?.json ?? [])
        .filter((item) => !externalJsonIds.has(item.id))
        .map((item) => item.id),
    ),
  ];
}

export function collectLinkableDocumentIds(world: World): Set<string> {
  return new Set(linkableIdsByKind(world).flatMap((group) => [...group]));
}

export function checkUniqueLinkableIds(world: World): string[] {
  return duplicates(
    linkableIdsByKind(world).flatMap((group) => [...group]),
  ).map((id) => `linkable document ID "${id}" collides across kinds`);
}

function directFolderDocumentIds(folder: SharedFolder): Set<string> {
  return new Set<string>([
    ...folder.notes.map((note) => note.id),
    ...(folder.records ?? []).map((record) => record.id),
    ...(folder.passcodes ?? []).map((passcode) => passcode.id),
    ...(folder.characterDocuments ?? []).map(characterDocumentId),
    ...(folder.photos ?? []),
    ...(folder.pdfs ?? []),
    ...(folder.videos ?? []),
    ...(folder.genericFiles ?? []),
    ...(folder.envFiles ?? []),
    ...(folder.jsonFiles ?? []),
  ]);
}

export function checkFolderCharacterDocuments(
  world: World,
  folder: SharedFolder,
): string[] {
  const refs = folder.characterDocuments;
  if (refs === undefined) return [];
  const where = `folder ${folder.name}`;
  if (refs.length === 0) {
    return [`${where}: characterDocuments is empty; leave it out`];
  }
  const characterIds = new Set(world.characters.map((c) => c.id));
  const problems: string[] = [];
  for (const ref of refs) {
    if (!characterIds.has(ref.character)) {
      problems.push(`${where} references unknown character ${ref.character}`);
      continue;
    }
    if (ref.character === world.device.owner) {
      problems.push(
        `${where} characterDocument ${ref.character} duplicates owner wallet`,
      );
      continue;
    }
    const character = findCharacter(world, ref.character);
    const hasDoc =
      ref.kind === "drivers_license"
        ? Boolean(character.documents.driversLicense)
        : Boolean(character.documents.passport);
    if (!hasDoc) {
      problems.push(
        `${where} references ${ref.kind} that ${ref.character} does not hold`,
      );
    }
  }
  problems.push(
    ...duplicates(refs.map(characterDocumentId)).map(
      (id) => `${where} lists characterDocument ${id} more than once`,
    ),
  );
  return problems;
}

export function checkFolderLinksAndPrimary(
  folder: SharedFolder,
  linkableIds: ReadonlySet<string>,
): string[] {
  const where = `folder ${folder.name}`;
  const direct = directFolderDocumentIds(folder);
  const problems: string[] = [];
  const linked = folder.linkedDocuments;
  if (linked !== undefined) {
    if (linked.length === 0) {
      problems.push(`${where}: linkedDocuments is empty; leave it out`);
    }
    for (const id of linked) {
      if (!linkableIds.has(id)) {
        problems.push(`${where} links unknown document ${id}`);
      } else if (direct.has(id)) {
        problems.push(`${where} links document ${id} already owned in it`);
      }
    }
    problems.push(
      ...duplicates(linked).map(
        (id) => `${where} links document ${id} more than once`,
      ),
    );
  }
  const { primaryDocument } = folder;
  if (primaryDocument !== undefined) {
    const linkedSet = new Set(linked ?? []);
    if (!primaryDocument.trim()) {
      problems.push(`${where} has a blank primaryDocument`);
    } else if (
      !direct.has(primaryDocument) &&
      !linkedSet.has(primaryDocument)
    ) {
      problems.push(
        `${where} primaryDocument ${primaryDocument} must be in the folder or linkedDocuments`,
      );
    }
  }
  return problems;
}

function checkExternalShareFolder(
  world: World,
  shareWhere: string,
  folder: ExternalShareFolder,
  jsonIds: ReadonlySet<string>,
  ownFolderJsonIds: ReadonlySet<string>,
  usedShareJson: string[],
  checkCalendarFn: (
    where: string,
    calendar: SharedCalendar,
    writers: ReadonlySet<string>,
  ) => string[],
): string[] {
  const problems: string[] = [];
  const fWhere = `${shareWhere} folder ${folder.name}`;
  if (!folder.name.trim() || folder.name.includes("/")) {
    problems.push(
      `${shareWhere} folder name "${folder.name}" is not a plain name`,
    );
  }
  if (!FOLDER_ACCESS.includes(folder.access)) {
    problems.push(`${fWhere} has unknown access ${folder.access}`);
  }
  problems.push(...checkFolderIcon(fWhere, folder.icon));
  for (const note of folder.notes) {
    problems.push(...checkNoteEntry(world, note));
  }
  for (const calendar of folder.calendars ?? []) {
    if (calendar.additions?.length) {
      problems.push(
        `${fWhere} calendar ${calendar.id} cannot declare additions`,
      );
    }
    problems.push(...checkCalendarFn(fWhere, calendar, new Set()));
  }
  for (const jsonId of folder.jsonFiles ?? []) {
    usedShareJson.push(jsonId);
    if (!jsonIds.has(jsonId)) {
      problems.push(`${fWhere} references unknown json file ${jsonId}`);
    } else if (ownFolderJsonIds.has(jsonId)) {
      problems.push(
        `${fWhere} json file ${jsonId} is also placed in an owner folder`,
      );
    }
  }
  return problems;
}

export function checkExternalShares(
  world: World,
  checkCalendarFn: (
    where: string,
    calendar: SharedCalendar,
    writers: ReadonlySet<string>,
  ) => string[],
): string[] {
  const shares = world.device.tearleads.externalShares;
  if (!shares?.length) return [];
  const groupSet = new Set(world.device.tearleads.groups);
  const provisionedMembers = new Set(
    world.device.addressBook
      .filter((entry) => entry.labels?.some((label) => groupSet.has(label)))
      .map((entry) => entry.character),
  );
  const jsonIds = new Set((world.device.files?.json ?? []).map((j) => j.id));
  const ownFolderJsonIds = new Set(
    allFolders(world.device.tearleads.folders).flatMap(
      (f) => f.jsonFiles ?? [],
    ),
  );
  const usedShareJson: string[] = [];
  const problems: string[] = [
    ...duplicates(shares.map((s) => s.owner)).map(
      (id) => `externalShare owner ${id} is listed more than once`,
    ),
    ...duplicates(shares.map((s) => s.organizationName)).map(
      (name) => `externalShare organizationName ${name} is used more than once`,
    ),
  ];
  for (const share of shares) {
    const where = `externalShare ${share.organizationName}`;
    if (!share.organizationName.trim()) {
      problems.push("externalShare has a blank organizationName");
    } else if (
      share.organizationName === world.device.tearleads.organizationName
    ) {
      problems.push(`${where} matches the owner's own organizationName`);
    }
    if (!provisionedMembers.has(share.owner)) {
      problems.push(
        `${where} owner ${share.owner} must belong to a tearleads group`,
      );
    }
    if (share.folders.length === 0) {
      problems.push(`${where} needs at least one shared folder`);
    }
    problems.push(
      ...duplicates(share.folders.map((f) => f.name)).map(
        (name) => `${where} lists folder ${name} more than once`,
      ),
      ...share.folders.flatMap((folder) =>
        checkExternalShareFolder(
          world,
          where,
          folder,
          jsonIds,
          ownFolderJsonIds,
          usedShareJson,
          checkCalendarFn,
        ),
      ),
    );
  }
  problems.push(
    ...duplicates(usedShareJson).map(
      (id) => `externalShare json file ${id} is placed in more than one folder`,
    ),
  );
  return problems;
}

export function checkTrash(world: World): string[] {
  const { trash } = world.device.tearleads;
  if (!trash) return [];
  const problems: string[] = [];
  if (trash.notes?.length === 0) {
    problems.push("trash.notes is empty; leave it out");
  }
  if (trash.passcodes?.length === 0) {
    problems.push("trash.passcodes is empty; leave it out");
  }
  for (const note of trash.notes ?? []) {
    problems.push(...checkNoteEntry(world, note));
  }
  return problems;
}

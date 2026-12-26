import {
  characterDocumentId,
  driversLicenseExpiration,
  findCharacter,
  findJurisdiction,
  findPassportIssuer,
  firstName,
  legalName,
  passportExpiration,
  resolveNoteText,
} from "../canon/derive";
import type {
  Character,
  CharacterDocumentRef,
  NoteAttachmentRef,
  Passcode,
  PostalAddress,
  World,
} from "../canon/types";
import { jsonSeedFile } from "./fileSeed";
import type {
  SeedAttachment,
  SeedContact,
  SeedExternalShare,
  SeedFile,
  SeedFolder,
  SeedFolderFile,
  SeedNote,
  SeedSpec,
  SeedTrash,
} from "./seedTypes";
import { folderFileTitle } from "./sharedRecords";

export const CHARACTER_DOC_FILES = {
  driversLicenseFront: (characterId: string) =>
    `doc-${characterId}-drivers-license-front.jpg`,
  driversLicenseBack: (characterId: string) =>
    `doc-${characterId}-drivers-license-back.jpg`,
  passport: (characterId: string) => `doc-${characterId}-passport.jpg`,
} as const;

export interface TrashExpectation {
  readonly notes: readonly string[];
  readonly files: readonly {
    readonly kind: string;
    readonly title: string;
  }[];
}

export interface ExternalShareFolderExpectation {
  readonly name: string;
  readonly icon?: string;
  readonly access: "read" | "write";
  readonly noteTitles: readonly string[];
  readonly fileTitles: readonly string[];
  readonly calendarNames: readonly string[];
}

export interface ExternalShareExpectation {
  readonly owner: string;
  readonly organizationName: string;
  readonly folders: readonly ExternalShareFolderExpectation[];
}

export interface FavoritesExpectation {
  readonly folders: readonly string[];
  readonly documents: readonly string[];
}

function toAddressRow(
  label: string,
  addr: PostalAddress,
): Readonly<Record<string, string>> {
  return {
    recordType: "postalAddress",
    label,
    street: addr.street,
    ...(addr.unit ? { extendedAddress: addr.unit } : {}),
    locality: addr.city,
    region: addr.region,
    postalCode: addr.postalCode,
    countryCode: addr.country,
  };
}

/** Build a SeedContact for either the owner or an address-book contact. */
export function buildSeedContact(
  world: World,
  character: Character,
  avatarFile: string,
  nickname?: string,
): SeedContact {
  const workAddress = character.occupation?.workAddress;
  const photos: SeedAttachment[] = world.device.household.photos
    .filter((photo) => photo.characters.includes(character.id))
    .map((photo) => ({
      file: `household-${photo.id}.jpg`,
      mimeType: "image/jpeg",
    }));
  return {
    id: character.id,
    avatar: {
      file: avatarFile,
      mimeType: "image/png",
    },
    ...(photos.length > 0 ? { photos } : {}),
    fields: {
      birthday: character.birthDate,
      firstName: firstName(character),
      lastName: character.name.family,
      ...(nickname ? { nickname } : {}),
    },
    rows: [
      toAddressRow("Home", character.address),
      ...(workAddress ? [toAddressRow("Work", workAddress)] : []),
    ],
  };
}

export function resolveNoteAttachments(
  world: World,
  refs: readonly NoteAttachmentRef[] | undefined,
): readonly SeedAttachment[] | undefined {
  if (!refs?.length) return undefined;
  return refs.map((ref): SeedAttachment => {
    if (ref.kind === "photo") {
      return { file: `household-${ref.id}.jpg`, mimeType: "image/jpeg" };
    }
    if (ref.kind === "pdf") {
      return { file: `${ref.id}.pdf`, mimeType: "application/pdf" };
    }
    const item = world.device.files?.generic.find((g) => g.id === ref.id);
    if (!item) {
      throw new Error(`Unknown generic file note attachment: ${ref.id}`);
    }
    return {
      file: `${item.id}.${item.extension}`,
      mimeType: item.mimeType,
    };
  });
}

export function buildDriversLicenseSeedFile(
  world: World,
  character: Character,
  files: { readonly front: string; readonly back: string },
  favorite?: true,
): SeedFile {
  const license = character.documents.driversLicense;
  if (!license) {
    throw new Error(`Character ${character.id} has no driversLicense.`);
  }
  const jurisdiction = findJurisdiction(world, license.jurisdiction);
  return {
    id: characterDocumentId({
      character: character.id,
      kind: "drivers_license",
    }),
    ...(favorite ? { favorite: true as const } : {}),
    kind: "drivers_license",
    fields: {
      expirationDate: driversLicenseExpiration(
        character,
        license,
        jurisdiction,
      ),
      licenseId: license.number,
    },
    attachments: [
      { file: files.front, mimeType: "image/jpeg", slot: "front" },
      { file: files.back, mimeType: "image/jpeg", slot: "back" },
    ],
  };
}

export function buildPassportSeedFile(
  world: World,
  character: Character,
  file: string,
  favorite?: true,
): SeedFile {
  const passport = character.documents.passport;
  if (!passport) {
    throw new Error(`Character ${character.id} has no passport.`);
  }
  const issuer = findPassportIssuer(world, passport.issuer);
  return {
    id: characterDocumentId({ character: character.id, kind: "passport" }),
    ...(favorite ? { favorite: true as const } : {}),
    kind: "passport",
    fields: {
      expirationDate: passportExpiration(passport, issuer),
      fullName: legalName(character),
      issuingCountry: issuer.name,
      passportNumber: passport.number,
    },
    attachments: [{ file, mimeType: "image/jpeg", slot: "passport-image" }],
  };
}

export function characterDocumentFile(
  world: World,
  ref: CharacterDocumentRef,
): SeedFolderFile {
  const character = findCharacter(world, ref.character);
  if (ref.kind === "drivers_license") {
    return buildDriversLicenseSeedFile(world, character, {
      front: CHARACTER_DOC_FILES.driversLicenseFront(character.id),
      back: CHARACTER_DOC_FILES.driversLicenseBack(character.id),
    });
  }
  return buildPassportSeedFile(
    world,
    character,
    CHARACTER_DOC_FILES.passport(character.id),
  );
}

export function buildSeedNote(
  world: World,
  note: {
    readonly id: string;
    readonly text: World["device"]["notes"][number]["text"];
    readonly attachments?: readonly NoteAttachmentRef[];
    readonly favorite?: true;
  },
): SeedNote {
  const attachments = resolveNoteAttachments(world, note.attachments);
  return {
    id: note.id,
    text: resolveNoteText(world, note),
    ...(attachments ? { attachments } : {}),
    ...(note.favorite ? { favorite: true as const } : {}),
  };
}

export function buildSeedTrash(
  world: World,
  toPasscodeFile: (passcode: Passcode) => SeedFile,
): SeedTrash | undefined {
  const { trash } = world.device.tearleads;
  if (!trash) return undefined;
  const notes = trash.notes?.map((note) => buildSeedNote(world, note));
  const files = trash.passcodes?.map(toPasscodeFile);
  if (!notes?.length && !files?.length) return undefined;
  return {
    ...(notes?.length ? { notes } : {}),
    ...(files?.length ? { files } : {}),
  };
}

export function buildSeedExternalShares(
  world: World,
): readonly SeedExternalShare[] | undefined {
  const shares = world.device.tearleads.externalShares;
  if (!shares?.length) return undefined;
  const jsonById = new Map(
    (world.device.files?.json ?? []).map((item) => [item.id, item]),
  );
  return shares.map((share) => ({
    owner: share.owner,
    organizationName: share.organizationName,
    folders: share.folders.map((folder) => {
      const files = (folder.jsonFiles ?? []).map((id) => {
        const item = jsonById.get(id);
        if (!item) {
          throw new Error(
            `Unknown json file in externalShare ${share.organizationName}/${folder.name}: ${id}`,
          );
        }
        return jsonSeedFile(item);
      });
      const calendars = (folder.calendars ?? []).map(
        ({ id: _id, ...calendar }) => calendar,
      );
      return {
        name: folder.name,
        ...(folder.icon ? { icon: folder.icon } : {}),
        access: folder.access,
        notes: folder.notes.map((note) => buildSeedNote(world, note)),
        ...(files.length > 0 ? { files } : {}),
        ...(calendars.length > 0 ? { calendars } : {}),
      };
    }),
  }));
}

export function buildTrashExpectation(
  trash: SeedTrash | undefined,
): TrashExpectation | undefined {
  if (!trash) return undefined;
  return {
    notes: (trash.notes ?? []).map((note) => note.text.split("\n")[0] ?? ""),
    files: (trash.files ?? []).map((file) => ({
      kind: file.kind,
      title: folderFileTitle(file),
    })),
  };
}

export function buildExternalShareExpectations(
  shares: readonly SeedExternalShare[] | undefined,
  rosterName: (id: string) => string,
): readonly ExternalShareExpectation[] | undefined {
  if (!shares?.length) return undefined;
  return shares.map((share) => ({
    owner: rosterName(share.owner),
    organizationName: share.organizationName,
    folders: share.folders.map((folder) => ({
      name: folder.name,
      ...(folder.icon ? { icon: folder.icon } : {}),
      access: folder.access,
      noteTitles: folder.notes.map((note) => note.text.split("\n")[0] ?? ""),
      fileTitles: (folder.files ?? []).map(folderFileTitle),
      calendarNames: (folder.calendars ?? []).map((cal) => cal.name),
    })),
  }));
}

function collectFolderFavorites(
  folders: readonly SeedFolder[],
  parentPath: readonly string[],
  outFolders: string[],
  outDocs: string[],
): void {
  for (const folder of folders) {
    const path = [...parentPath, folder.name];
    if (folder.favorite) outFolders.push(path.join("/"));
    for (const note of folder.notes) {
      if (note.favorite) outDocs.push(note.text.split("\n")[0] ?? "");
    }
    for (const file of folder.files ?? []) {
      if (file.favorite) outDocs.push(folderFileTitle(file));
    }
    collectFolderFavorites(folder.folders ?? [], path, outFolders, outDocs);
  }
}

export function buildFavoritesExpectation(
  seed: SeedSpec,
): FavoritesExpectation | undefined {
  const folders: string[] = [];
  const documents: string[] = [];
  for (const note of seed.notes) {
    if (note.favorite) documents.push(note.text.split("\n")[0] ?? "");
  }
  for (const file of seed.files) {
    if (file.favorite) documents.push(folderFileTitle(file));
  }
  collectFolderFavorites(seed.folders, [], folders, documents);
  if (folders.length === 0 && documents.length === 0) return undefined;
  return { folders, documents };
}

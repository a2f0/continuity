import {
  driversLicenseExpiration,
  findCharacter,
  findJurisdiction,
  findPassportIssuer,
  legalName,
  passportExpiration,
  resolveNoteText,
} from "../canon/derive";
import {
  birthCertificateFields,
  creditCardFields,
} from "../canon/documentFields";
import type { Passcode, SharedFolder, World } from "../canon/types";
import type { BuiltDeviceFiles } from "../genesis/media";
import {
  envSeedFile,
  genericSeedFile,
  jsonSeedFile,
  rootDeviceFiles,
  videoSeedFile,
} from "./fileSeed";
import {
  familyPhotoFile,
  type HouseholdExpectations,
  type HouseholdPhotoMetadata,
  householdExpectations,
  householdFiles,
} from "./householdSeed";
import {
  type PdfExpectation,
  type PdfMetadata,
  pdfExpectations,
  pdfSeedFile,
  rootPdfFiles,
} from "./pdfSeed";
import type {
  SeedCalendar,
  SeedFile,
  SeedFileAddition,
  SeedFolder,
  SeedFolderFile,
  SeedGroup,
  SeedSpec,
} from "./seedTypes";
import {
  folderFileTitle,
  personalRecordFile,
  sharedRecordFile,
} from "./sharedRecords";
import {
  buildExternalShareExpectations,
  buildFavoritesExpectation,
  buildSeedContact,
  buildSeedExternalShares,
  buildSeedNote,
  buildSeedTrash,
  buildTrashExpectation,
  characterDocumentFile,
  type ExternalShareExpectation,
  type FavoritesExpectation,
  resolveNoteAttachments,
  type TrashExpectation,
} from "./v9SeedHelpers";

interface PasscodeExpectation {
  readonly title: string;
  readonly fields: Readonly<Record<string, string>>;
  readonly attributeCount: number;
  readonly folderPath?: readonly string[];
}

interface FolderNoteExpectation {
  readonly title: string;
  /** The note once every addition is in. */
  readonly text: string;
  /** Roster names of the members who add to it, in order. */
  readonly authors: readonly string[];
  readonly attachmentCount?: number;
  readonly favorite?: true;
}

interface FolderFileExpectation {
  readonly kind: string;
  readonly title: string;
  readonly imageCount: number;
  /**
   * For a file members add to: the owner's fields and rows, then what each
   * member changes, in order, with roster names in place of contact IDs.
   */
  readonly fields?: Readonly<Record<string, string>>;
  readonly rows?: readonly Readonly<Record<string, string>>[];
  readonly additions?: readonly SeedFileAddition[];
}

interface FolderCalendarExpectation {
  readonly name: string;
  readonly color: SeedCalendar["color"];
  readonly timeZone: string;
  readonly eventTitles: readonly string[];
  readonly authors?: readonly string[];
}

interface FolderExpectation {
  readonly name: string;
  readonly icon?: string;
  readonly favorite?: true;
  readonly grants: SeedFolder["grants"];
  readonly notes: readonly FolderNoteExpectation[];
  readonly files?: readonly FolderFileExpectation[];
  readonly calendars?: readonly FolderCalendarExpectation[];
  readonly linkedDocuments?: readonly string[];
  readonly primaryDocument?: string;
  readonly folders?: readonly FolderExpectation[];
}

/** A root or folder document summary used by screenshot captures and tests. */
export interface SeedDocumentExpectation {
  readonly kind: string;
  readonly title: string;
  readonly imageCount: number;
  readonly rowCount?: number;
  readonly folderPath?: readonly string[];
  readonly fields: Readonly<Record<string, string>>;
}

/** Strings tearleads' screenshot run asserts on after loading the seed. */
export interface SeedExpectations extends HouseholdExpectations {
  readonly schemaVersion: 9;
  readonly organizationName?: string;
  readonly owner?: {
    readonly displayName: string;
    readonly photoCount: number;
  };
  /** Each group with its members' roster names in place of contact IDs. */
  readonly groups: readonly SeedGroup[];
  readonly passcodes: readonly PasscodeExpectation[];
  readonly pdfs: readonly PdfExpectation[];
  readonly folders: readonly FolderExpectation[];
  readonly driversLicenses: readonly SeedDocumentExpectation[];
  readonly passports: readonly SeedDocumentExpectation[];
  readonly insurancePolicies: readonly SeedDocumentExpectation[];
  readonly licenses: readonly SeedDocumentExpectation[];
  readonly eyeglassPrescriptions: readonly SeedDocumentExpectation[];
  readonly medications: readonly SeedDocumentExpectation[];
  readonly todoLists: readonly SeedDocumentExpectation[];
  readonly envFiles: readonly SeedDocumentExpectation[];
  readonly jsonFiles: readonly SeedDocumentExpectation[];
  readonly audio: readonly SeedDocumentExpectation[];
  readonly videos: readonly SeedDocumentExpectation[];
  readonly genericFiles: readonly SeedDocumentExpectation[];
  readonly favorites?: FavoritesExpectation;
  readonly trash?: TrashExpectation;
  readonly externalShares?: readonly ExternalShareExpectation[];
  readonly contact: { readonly displayName: string };
  readonly note: { readonly title: string; readonly bodyLine: string };
  readonly driversLicense?: {
    readonly title: string;
    readonly imageCount: number;
  };
  readonly passport?: { readonly title: string; readonly imageCount: number };
  readonly birthCertificate?: {
    readonly title: string;
    readonly imageCount: number;
  };
  readonly creditCard?: { readonly title: string; readonly imageCount: number };
}

export const TEARLEADS_FILES = {
  avatar: (characterId: string) => `avatar-${characterId}.png`,
  driversLicenseBack: "drivers-license-back.jpg",
  driversLicenseFront: "drivers-license-front.jpg",
  passport: "passport.jpg",
  birthCertificate: "birth-certificate.jpg",
  creditCardFront: "credit-card-front.jpg",
  creditCardBack: "credit-card-back.jpg",
} as const;

function walletFiles(world: World): SeedFile[] {
  const owner = findCharacter(world, world.device.owner);
  const favorites = new Set(world.device.tearleads.favoriteWallet ?? []);
  const files: SeedFile[] = [];
  const license = owner.documents.driversLicense;
  if (world.device.wallet.includes("drivers_license") && license) {
    const jurisdiction = findJurisdiction(world, license.jurisdiction);
    files.push({
      id: `${owner.id}-drivers-license`,
      ...(favorites.has("drivers_license") ? { favorite: true as const } : {}),
      attachments: [
        {
          file: TEARLEADS_FILES.driversLicenseFront,
          mimeType: "image/jpeg",
          slot: "front",
        },
        {
          file: TEARLEADS_FILES.driversLicenseBack,
          mimeType: "image/jpeg",
          slot: "back",
        },
      ],
      fields: {
        expirationDate: driversLicenseExpiration(owner, license, jurisdiction),
        licenseId: license.number,
      },
      kind: "drivers_license",
    });
  }
  const passport = owner.documents.passport;
  if (world.device.wallet.includes("passport") && passport) {
    const issuer = findPassportIssuer(world, passport.issuer);
    files.push({
      id: `${owner.id}-passport`,
      ...(favorites.has("passport") ? { favorite: true as const } : {}),
      attachments: [
        {
          file: TEARLEADS_FILES.passport,
          mimeType: "image/jpeg",
          slot: "passport-image",
        },
      ],
      fields: {
        expirationDate: passportExpiration(passport, issuer),
        fullName: legalName(owner),
        issuingCountry: issuer.name,
        passportNumber: passport.number,
      },
      kind: "passport",
    });
  }
  const { birthCertificate, creditCard } = owner.documents;
  if (world.device.wallet.includes("birth_certificate") && birthCertificate) {
    files.push({
      id: `${owner.id}-birth-certificate`,
      ...(favorites.has("birth_certificate")
        ? { favorite: true as const }
        : {}),
      kind: "birth_certificate",
      fields: birthCertificateFields(world, owner, birthCertificate),
      attachments: [
        {
          file: TEARLEADS_FILES.birthCertificate,
          mimeType: "image/jpeg",
          slot: "birth-certificate-image",
        },
      ],
    });
  }
  if (world.device.wallet.includes("credit_card") && creditCard) {
    files.push({
      id: `${owner.id}-credit-card`,
      ...(favorites.has("credit_card") ? { favorite: true as const } : {}),
      kind: "credit_card",
      fields: creditCardFields(owner, creditCard),
      attachments: [
        {
          file: TEARLEADS_FILES.creditCardFront,
          mimeType: "image/jpeg",
          slot: "credit-card-front-image",
        },
        {
          file: TEARLEADS_FILES.creditCardBack,
          mimeType: "image/jpeg",
          slot: "credit-card-back-image",
        },
      ],
    });
  }
  return files;
}

/** A passcode as tearleads stores it: blank fields are left out. */
function passcodeFile(passcode: Passcode): SeedFile {
  const fields = Object.fromEntries(
    Object.entries({
      title: passcode.title,
      username: passcode.username,
      password: passcode.password,
      url: passcode.url,
      otp: passcode.otp,
      expirationDate: passcode.expirationDate,
      notes: passcode.notes,
      tags: passcode.tags?.join(", "),
    }).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
  const rows = (passcode.attributes ?? []).map((attribute) => ({
    name: attribute.name,
    value: attribute.value,
    ...(attribute.protected ? { protected: "true" } : {}),
  }));
  return {
    id: passcode.id,
    kind: "passcode",
    fields,
    attachments: [],
    ...(rows.length ? { rows } : {}),
  };
}

function mapFolderRefs<T>(
  folderName: string,
  noun: string,
  ids: readonly string[] | undefined,
  items: readonly (T & { readonly id: string })[],
  toSeedFile: (item: T) => SeedFolderFile,
): SeedFolderFile[] {
  if (!ids?.length) return [];
  const byId = new Map(items.map((item) => [item.id, item]));
  return ids.map((id) => {
    const item = byId.get(id);
    if (!item) {
      throw new Error(`Unknown ${noun} in folder ${folderName}: ${id}`);
    }
    return toSeedFile(item);
  });
}

function buildFolderFiles(
  world: World,
  folder: SharedFolder,
  photos: ReadonlyMap<string, HouseholdPhotoMetadata>,
  pdfs: ReadonlyMap<string, PdfMetadata>,
  deviceFiles: BuiltDeviceFiles,
): SeedFolderFile[] {
  return [
    ...mapFolderRefs(
      folder.name,
      "household photo",
      folder.photos,
      world.device.household.photos,
      (photo) => familyPhotoFile(photo, photos),
    ),
    ...(folder.records ?? []).map(sharedRecordFile),
    ...(folder.passcodes ?? []).map(passcodeFile),
    ...(folder.characterDocuments ?? []).map((ref) =>
      characterDocumentFile(world, ref),
    ),
    ...mapFolderRefs(
      folder.name,
      "PDF",
      folder.pdfs,
      world.device.pdfs,
      (pdf) => pdfSeedFile(pdf, pdfs),
    ),
    ...mapFolderRefs(
      folder.name,
      "video",
      folder.videos,
      world.device.files?.videos ?? [],
      (video) => videoSeedFile(video, deviceFiles),
    ),
    ...mapFolderRefs(
      folder.name,
      "generic file",
      folder.genericFiles,
      world.device.files?.generic ?? [],
      (generic) => genericSeedFile(generic, deviceFiles),
    ),
    ...mapFolderRefs(
      folder.name,
      "env file",
      folder.envFiles,
      world.device.files?.env ?? [],
      envSeedFile,
    ),
    ...mapFolderRefs(
      folder.name,
      "json file",
      folder.jsonFiles,
      world.device.files?.json ?? [],
      jsonSeedFile,
    ),
  ];
}

function buildSeedFolder(
  world: World,
  folder: SharedFolder,
  photos: ReadonlyMap<string, HouseholdPhotoMetadata>,
  pdfs: ReadonlyMap<string, PdfMetadata>,
  deviceFiles: BuiltDeviceFiles,
): SeedFolder {
  const files = buildFolderFiles(world, folder, photos, pdfs, deviceFiles);
  const calendars: SeedCalendar[] = (folder.calendars ?? []).map(
    ({ id: _id, ...calendar }) => calendar,
  );
  const children: SeedFolder[] = (folder.folders ?? []).map((child) =>
    buildSeedFolder(world, child, photos, pdfs, deviceFiles),
  );
  return {
    name: folder.name,
    ...(folder.icon ? { icon: folder.icon } : {}),
    ...(folder.favorite ? { favorite: true as const } : {}),
    grants: folder.grants,
    notes: folder.notes.map((note) => {
      const attachments = resolveNoteAttachments(world, note.attachments);
      return {
        id: note.id,
        text: resolveNoteText(world, note),
        additions: note.additions,
        ...(attachments ? { attachments } : {}),
        ...(note.favorite ? { favorite: true as const } : {}),
      };
    }),
    ...(files.length ? { files } : {}),
    ...(calendars.length ? { calendars } : {}),
    ...(folder.linkedDocuments?.length
      ? { linkedDocuments: folder.linkedDocuments }
      : {}),
    ...(folder.primaryDocument
      ? { primaryDocument: folder.primaryDocument }
      : {}),
    ...(children.length ? { folders: children } : {}),
  };
}

/** One group per configured label, holding everyone saved with it. */
function organizationGroups(world: World): SeedGroup[] {
  return world.device.tearleads.groups.map((name) => {
    const members = world.device.addressBook
      .filter((entry) => entry.labels?.includes(name))
      .map((entry) => entry.character);
    if (!members.length)
      throw new Error(`No address-book entry has the group label ${name}.`);
    return { name, members };
  });
}

export function buildTearleadsSeed(
  world: World,
  photos: ReadonlyMap<string, HouseholdPhotoMetadata>,
  pdfs: ReadonlyMap<string, PdfMetadata>,
  deviceFiles: BuiltDeviceFiles,
): SeedSpec {
  const { device } = world;
  const ownerCharacter = findCharacter(world, device.owner);
  const trash = buildSeedTrash(world, passcodeFile);
  const externalShares = buildSeedExternalShares(world);
  return {
    schemaVersion: 9,
    ...(device.tearleads.organizationName
      ? { organizationName: device.tearleads.organizationName }
      : {}),
    owner: buildSeedContact(
      world,
      ownerCharacter,
      TEARLEADS_FILES.avatar(ownerCharacter.id),
    ),
    contacts: device.addressBook.map((entry) => {
      const character = findCharacter(world, entry.character);
      return buildSeedContact(
        world,
        character,
        TEARLEADS_FILES.avatar(character.id),
        entry.nickname,
      );
    }),
    files: [
      ...walletFiles(world),
      ...householdFiles(world, photos),
      ...(world.device.records ?? []).map(personalRecordFile),
      ...world.device.passcodes.map(passcodeFile),
      ...rootPdfFiles(world, pdfs),
      ...rootDeviceFiles(world, deviceFiles),
    ],
    groups: organizationGroups(world),
    folders: world.device.tearleads.folders.map((folder) =>
      buildSeedFolder(world, folder, photos, pdfs, deviceFiles),
    ),
    ...(trash ? { trash } : {}),
    ...(externalShares ? { externalShares } : {}),
    identitySeedPhrase: device.tearleads.identitySeedPhrase,
    notes: device.notes.map((note) => buildSeedNote(world, note)),
  };
}

function folderExpectation(
  folder: SeedFolder,
  rosterName: (id: string) => string,
): FolderExpectation {
  const children = (folder.folders ?? []).map((child) =>
    folderExpectation(child, rosterName),
  );
  return {
    name: folder.name,
    ...(folder.icon ? { icon: folder.icon } : {}),
    ...(folder.favorite ? { favorite: true as const } : {}),
    grants: folder.grants,
    notes: folder.notes.map((note) => ({
      title: note.text.split("\n")[0] ?? "",
      text: [note.text, ...note.additions.map(({ text }) => text)].join("\n"),
      authors: note.additions.map(({ author }) => rosterName(author)),
      ...(note.attachments?.length
        ? { attachmentCount: note.attachments.length }
        : {}),
      ...(note.favorite ? { favorite: true as const } : {}),
    })),
    ...(folder.files?.length
      ? {
          files: folder.files.map((file) => ({
            kind: file.kind,
            title: folderFileTitle(file),
            imageCount: file.attachments.length,
            ...(file.additions
              ? {
                  fields: file.fields,
                  ...(file.rows ? { rows: file.rows } : {}),
                  additions: file.additions.map((addition) => ({
                    ...addition,
                    author: rosterName(addition.author),
                  })),
                }
              : {}),
          })),
        }
      : {}),
    ...(folder.calendars?.length
      ? {
          calendars: folder.calendars.map((calendar) => {
            const additionEvents = (calendar.additions ?? []).flatMap(
              (addition) => addition.events,
            );
            const authors = (calendar.additions ?? []).map(({ author }) =>
              rosterName(author),
            );
            return {
              name: calendar.name,
              color: calendar.color,
              timeZone: calendar.timeZone,
              eventTitles: [...calendar.events, ...additionEvents].map(
                ({ title }) => title,
              ),
              ...(authors.length ? { authors } : {}),
            };
          }),
        }
      : {}),
    ...(folder.linkedDocuments?.length
      ? { linkedDocuments: folder.linkedDocuments }
      : {}),
    ...(folder.primaryDocument
      ? { primaryDocument: folder.primaryDocument }
      : {}),
    ...(children.length ? { folders: children } : {}),
  };
}

function collectSeedFilesWithPaths(
  files: readonly SeedFile[],
  folders: readonly SeedFolder[],
  parentPath: readonly string[] = [],
): readonly {
  readonly file: SeedFolderFile;
  readonly folderPath?: readonly string[];
}[] {
  const entries: {
    readonly file: SeedFolderFile;
    readonly folderPath?: readonly string[];
  }[] = parentPath.length === 0 ? files.map((file) => ({ file })) : [];
  for (const folder of folders) {
    const path = [...parentPath, folder.name];
    for (const file of folder.files ?? []) {
      entries.push({ file, folderPath: path });
    }
    entries.push(...collectSeedFilesWithPaths([], folder.folders ?? [], path));
  }
  return entries;
}

function documentExpectationsByKind(
  allFiles: readonly {
    readonly file: SeedFolderFile;
    readonly folderPath?: readonly string[];
  }[],
  kind: string,
): SeedDocumentExpectation[] {
  return allFiles
    .filter(({ file }) => file.kind === kind)
    .map(({ file, folderPath }) => {
      const mergedFields: Record<string, string> = { ...file.fields };
      let totalRows = file.rows?.length ?? 0;
      for (const addition of file.additions ?? []) {
        if (addition.fields) Object.assign(mergedFields, addition.fields);
        totalRows += addition.rows?.length ?? 0;
      }
      return {
        kind: file.kind,
        title: folderFileTitle(file),
        imageCount: file.attachments.length,
        ...(totalRows > 0 ? { rowCount: totalRows } : {}),
        ...(folderPath ? { folderPath } : {}),
        fields: mergedFields,
      };
    });
}

function passcodeExpectations(
  allFiles: readonly {
    readonly file: SeedFolderFile;
    readonly folderPath?: readonly string[];
  }[],
): PasscodeExpectation[] {
  return allFiles
    .filter(({ file }) => file.kind === "passcode")
    .map(({ file: { fields, rows }, folderPath }) => {
      const { title = "" } = fields;
      return {
        title,
        fields,
        attributeCount: rows?.length ?? 0,
        ...(folderPath ? { folderPath } : {}),
      };
    });
}

function walletExpectations(seed: SeedSpec) {
  const imageTitle = (kind: string, prefix: string, field: string) => {
    const file = seed.files.find((item) => item.kind === kind);
    return file
      ? {
          imageCount: file.attachments.length,
          title: `${prefix} ${file.fields[field] ?? ""}`,
        }
      : undefined;
  };
  const driversLicense = imageTitle(
    "drivers_license",
    "Driver's License",
    "licenseId",
  );
  const passport = imageTitle("passport", "Passport", "passportNumber");
  const birthCertificate = imageTitle(
    "birth_certificate",
    "Birth Certificate",
    "fullName",
  );
  const card = seed.files.find((file) => file.kind === "credit_card");
  const { issuer, cardNumber } = card?.fields ?? {};
  const creditCard = card
    ? {
        title: `${issuer} ending in ${cardNumber?.replaceAll(/\D/g, "").slice(-4)}`,
        imageCount: card.attachments.length,
      }
    : undefined;
  return {
    ...(birthCertificate ? { birthCertificate } : {}),
    ...(creditCard ? { creditCard } : {}),
    ...(driversLicense ? { driversLicense } : {}),
    ...(passport ? { passport } : {}),
  };
}

export function buildSeedExpectations(seed: SeedSpec): SeedExpectations {
  const contact = seed.contacts.find((item) => !item.fields.nickname);
  const [noteText] = seed.notes.map((note) => note.text);
  if (!contact || !noteText) {
    throw new Error(
      "The seed needs a contact without a nickname and at least one note.",
    );
  }
  const [title = "", bodyLine = ""] = noteText.split("\n");
  const rosterName = (id: string) => {
    const member = seed.contacts.find((item) => item.id === id);
    if (!member) throw new Error(`Group member ${id} is not a contact.`);
    return `${member.fields.firstName} ${member.fields.lastName}`;
  };
  const allFiles = collectSeedFilesWithPaths(seed.files, seed.folders);
  const favorites = buildFavoritesExpectation(seed);
  const trash = buildTrashExpectation(seed.trash);
  const externalShares = buildExternalShareExpectations(
    seed.externalShares,
    rosterName,
  );
  return {
    schemaVersion: 9,
    ...(seed.organizationName
      ? { organizationName: seed.organizationName }
      : {}),
    ...(seed.owner
      ? {
          owner: {
            displayName: `${seed.owner.fields.firstName} ${seed.owner.fields.lastName}`,
            photoCount:
              (seed.owner.avatar ? 1 : 0) + (seed.owner.photos?.length ?? 0),
          },
        }
      : {}),
    ...householdExpectations(seed.files, seed.folders),
    groups: seed.groups.map((group) => ({
      name: group.name,
      members: group.members.map(rosterName),
    })),
    passcodes: passcodeExpectations(allFiles),
    pdfs: pdfExpectations(seed.files, seed.folders),
    folders: seed.folders.map((folder) =>
      folderExpectation(folder, rosterName),
    ),
    driversLicenses: documentExpectationsByKind(allFiles, "drivers_license"),
    passports: documentExpectationsByKind(allFiles, "passport"),
    insurancePolicies: documentExpectationsByKind(allFiles, "insurance_policy"),
    licenses: documentExpectationsByKind(allFiles, "license"),
    eyeglassPrescriptions: documentExpectationsByKind(
      allFiles,
      "eyeglass_prescription",
    ),
    medications: documentExpectationsByKind(allFiles, "medication"),
    todoLists: documentExpectationsByKind(allFiles, "todo_list"),
    envFiles: documentExpectationsByKind(allFiles, "env_file"),
    jsonFiles: documentExpectationsByKind(allFiles, "json_file"),
    audio: documentExpectationsByKind(allFiles, "audio"),
    videos: documentExpectationsByKind(allFiles, "video"),
    genericFiles: documentExpectationsByKind(allFiles, "generic_file"),
    ...(favorites ? { favorites } : {}),
    ...(trash ? { trash } : {}),
    ...(externalShares ? { externalShares } : {}),
    contact: {
      displayName: `${contact.fields.firstName} ${contact.fields.lastName}`,
    },
    note: { bodyLine, title },
    ...walletExpectations(seed),
  };
}

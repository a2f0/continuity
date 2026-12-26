import type { PersonalRecord, SharedRecord } from "../canon/types";
import { recordSeedAttachments } from "../genesis/recordAttachments";
import type { SeedFile, SeedFileAddition, SeedFolderFile } from "./seedTypes";

type Row = Readonly<Record<string, string>>;

// tearleads orders to-do items by a base-62 fractional key in each row's
// `order` cell. One digit per item, in list order, keeps the list as written;
// a key may not end in the zero digit, so the digits start at 1.
const ORDER_DIGITS =
  "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function createRowOrderer(record: PersonalRecord) {
  let next = 0;
  return (rows: readonly Row[] | undefined) => {
    if (!rows?.length) return {};
    if (record.kind !== "todo_list") return { rows };
    return {
      rows: rows.map((row) => {
        const order = ORDER_DIGITS[next];
        next += 1;
        if (!order) throw new Error(`Too many to-do items in ${record.id}.`);
        return { ...row, order };
      }),
    };
  };
}

/** A personal root record as a tearleads SeedFile. */
export function personalRecordFile(record: PersonalRecord): SeedFile {
  const seedRows = createRowOrderer(record);
  return {
    kind: record.kind,
    fields: record.fields,
    attachments: recordSeedAttachments(record),
    ...seedRows(record.rows),
  };
}

/**
 * A shared record as the tearleads folder file its owner writes, with each
 * member's additions. To-do items gain their `order` keys, numbered through
 * the owner's rows and then each addition's, so members' items follow.
 */
export function sharedRecordFile(record: SharedRecord): SeedFolderFile {
  const seedRows = createRowOrderer(record);
  const owner = seedRows(record.rows);
  const additions: SeedFileAddition[] = record.additions.map((addition) => ({
    author: addition.author,
    ...(addition.fields ? { fields: addition.fields } : {}),
    ...seedRows(addition.rows),
  }));
  return {
    kind: record.kind,
    fields: record.fields,
    attachments: recordSeedAttachments(record),
    ...owner,
    ...(additions.length ? { additions } : {}),
  };
}

const POLICY_TYPE_LABELS: Readonly<Record<string, string>> = {
  auto: "Auto",
  dental: "Dental",
  health: "Health",
  home: "Home",
  life: "Life",
  renters: "Renters",
  vision: "Vision",
};

const LICENSE_TYPE_LABELS: Readonly<Record<string, string>> = {
  boating: "Boating License",
  concealed_carry: "Concealed Carry Permit",
  firearm: "Firearm License",
  fishing: "Fishing License",
  hunter_education: "Hunter Education Certificate",
  hunting: "Hunting License",
  hunting_fishing: "Hunting and Fishing License",
  trapping: "Trapping License",
};

/** The title tearleads derives for a structured or file document. */
export function folderFileTitle({ kind, fields }: SeedFile): string {
  const {
    fileName,
    insurer,
    issueDate,
    jurisdiction,
    licenseType,
    listName,
    make,
    medicationName,
    model,
    patientName,
    policyType,
    strength,
    title,
    trackerName,
    year,
  } = fields;
  switch (kind) {
    case "insurance_policy":
      return [insurer, POLICY_TYPE_LABELS[policyType ?? ""], "Insurance"]
        .filter(Boolean)
        .join(" ");
    case "license":
      return [
        jurisdiction,
        (licenseType && LICENSE_TYPE_LABELS[licenseType]) || "License",
      ]
        .filter(Boolean)
        .join(" ");
    case "eyeglass_prescription": {
      const detail = [patientName?.trim(), issueDate?.trim()]
        .filter(Boolean)
        .join(" · ");
      return detail
        ? `Eyeglass Prescription ${detail}`
        : "Untitled eyeglass prescription";
    }
    case "medication":
      return [medicationName?.trim(), strength?.trim()]
        .filter(Boolean)
        .join(" ");
    case "vehicle":
      return [year?.trim(), make?.trim(), model?.trim()]
        .filter(Boolean)
        .join(" ");
    case "blood_pressure":
      return trackerName ?? "";
    case "todo_list":
      return listName ?? "";
    default:
      return fileName ?? title ?? "";
  }
}

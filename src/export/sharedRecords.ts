import type { SharedRecord } from "../canon/types";
import type { SeedFileAddition, SeedFolderFile } from "./seedTypes";

type Row = Readonly<Record<string, string>>;

// tearleads orders to-do items by a base-62 fractional key in each row's
// `order` cell. One digit per item, in list order, keeps the list as written;
// a key may not end in the zero digit, so the digits start at 1.
const ORDER_DIGITS =
  "123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

/**
 * A shared record as the tearleads folder file its owner writes, with each
 * member's additions. To-do items gain their `order` keys, numbered through
 * the owner's rows and then each addition's, so members' items follow.
 */
export function sharedRecordFile(record: SharedRecord): SeedFolderFile {
  let next = 0;
  const seedRows = (rows: readonly Row[] | undefined) => {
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
  const owner = seedRows(record.rows);
  const additions: SeedFileAddition[] = record.additions.map((addition) => ({
    author: addition.author,
    ...(addition.fields ? { fields: addition.fields } : {}),
    ...seedRows(addition.rows),
  }));
  return {
    kind: record.kind,
    fields: record.fields,
    attachments: [],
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

/** The title tearleads derives for a folder file, which lists show. */
export function folderFileTitle({ kind, fields }: SeedFolderFile): string {
  const { fileName, insurer, listName, policyType, title, trackerName } =
    fields;
  switch (kind) {
    case "insurance_policy":
      return [insurer, POLICY_TYPE_LABELS[policyType ?? ""], "Insurance"]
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

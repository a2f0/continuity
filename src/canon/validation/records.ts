import { compareDates, isIsoDate } from "../dates";
import type {
  RecordAddition,
  SharedFolder,
  SharedRecord,
  SharedRecordKind,
} from "../types";
import { isBloodPressureReading, isOffsetTimestamp } from "./household";
import { duplicates } from "./identifiers";

interface RecordShape {
  /**
   * The fields tearleads titles the document from. The owner sets them and no
   * addition changes them, so the title in `expectations.json` holds.
   */
  readonly title: readonly string[];
  /** tearleads' structured field names for the kind. */
  readonly fields: readonly string[];
  /** The cells a row of the kind may carry; empty when it has no rows. */
  readonly cells: readonly string[];
}

/** The tearleads fields and row cells each shared record kind may carry. */
const RECORD_SHAPES: Readonly<Record<SharedRecordKind, RecordShape>> = {
  insurance_policy: {
    title: ["insurer", "policyType"],
    fields: [
      "policyType",
      "insurer",
      "planName",
      "policyNumber",
      "policyholder",
      "insured",
      "effectiveDate",
      "expirationDate",
      "agentName",
      "agentPhone",
    ],
    cells: [],
  },
  blood_pressure: {
    title: ["trackerName"],
    fields: ["trackerName"],
    cells: ["measuredAt", "systolic", "diastolic", "pulse", "notes"],
  },
  todo_list: {
    title: ["listName"],
    fields: ["listName", "description"],
    cells: ["text", "completedAt", "notes"],
  },
};

/** tearleads' policy types whose title reads "<insurer> <Type> Insurance". */
const INSURANCE_POLICY_TYPES: readonly string[] = [
  "health",
  "dental",
  "vision",
  "auto",
  "home",
  "renters",
  "life",
];

// tearleads orders to-do items by one base-62 digit each, and a key may not
// end in the zero digit (`src/export/sharedRecords.ts`).
const MAX_TODO_ITEMS = 61;

// 555-0100 through 555-0199 is the NANP range reserved for fiction.
const PHONE_PATTERN = /^\(\d{3}\) 555-01\d{2}$/;
const ID_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u;

type Row = Readonly<Record<string, string>>;

function checkValues(
  where: string,
  values: Row,
  allowed: readonly string[],
  noun: string,
): string[] {
  return Object.entries(values).flatMap(([key, value]) => [
    ...(allowed.includes(key)
      ? []
      : [`${where} has an unknown ${noun} ${key}`]),
    ...(value.trim() ? [] : [`${where} has a blank ${noun} ${key}`]),
  ]);
}

function checkRows(
  where: string,
  rows: readonly Row[] | undefined,
  shape: RecordShape,
): string[] {
  if (rows === undefined) return [];
  if (shape.cells.length === 0) return [`${where} cannot have rows`];
  if (rows.length === 0) return [`${where} lists no rows; leave rows out`];
  return rows.flatMap((row) =>
    Object.keys(row).length === 0
      ? [`${where} has an empty row`]
      : checkValues(where, row, shape.cells, "cell"),
  );
}

/** The format of each policy field one write sets, whoever wrote it. */
function checkPolicyFields(where: string, fields: Row): string[] {
  const problems: string[] = [];
  const { policyType, effectiveDate, expirationDate, agentPhone } = fields;
  if (
    policyType !== undefined &&
    !INSURANCE_POLICY_TYPES.includes(policyType)
  ) {
    problems.push(`${where} has an unknown policyType ${policyType}`);
  }
  for (const [name, date] of [
    ["effectiveDate", effectiveDate],
    ["expirationDate", expirationDate],
  ] as const) {
    if (date !== undefined && !isIsoDate(date)) {
      problems.push(`${where} ${name} ${date} is not a calendar date`);
    }
  }
  if (agentPhone !== undefined && !PHONE_PATTERN.test(agentPhone)) {
    problems.push(
      `${where} agentPhone ${agentPhone} must be "(NPA) 555-01XX" (reserved for fiction)`,
    );
  }
  return problems;
}

/** The policy as it ends up: its dates, whoever set each, are in order. */
function checkPolicyDates(where: string, fields: Row): string[] {
  const { effectiveDate, expirationDate } = fields;
  return effectiveDate &&
    expirationDate &&
    isIsoDate(effectiveDate) &&
    isIsoDate(expirationDate) &&
    compareDates(expirationDate, effectiveDate) < 0
    ? [`${where} expires before it takes effect`]
    : [];
}

function checkTimestamp(
  where: string,
  value: string | undefined,
  asOf: string,
): string[] {
  if (value === undefined) return [];
  if (!isOffsetTimestamp(value))
    return [`${where} has an invalid timestamp ${value}`];
  return value.slice(0, 10) > asOf
    ? [`${where} has a future timestamp ${value}`]
    : [];
}

function checkReadings(
  where: string,
  rows: readonly Row[],
  asOf: string,
): string[] {
  const times = rows.flatMap(({ measuredAt }) => measuredAt ?? []);
  return [
    ...rows.flatMap((row) => {
      const { measuredAt } = row;
      return [
        ...(measuredAt === undefined
          ? [`${where} has a reading without measuredAt`]
          : checkTimestamp(where, measuredAt, asOf)),
        ...(isBloodPressureReading(row)
          ? []
          : [`${where} has an invalid blood pressure reading`]),
      ];
    }),
    ...duplicates(times).map(
      (time) => `${where} has more than one reading at ${time}`,
    ),
  ];
}

function checkTodoItems(
  where: string,
  rows: readonly Row[],
  asOf: string,
): string[] {
  const texts = rows.flatMap(({ text }) => text ?? []);
  return [
    ...(rows.length > MAX_TODO_ITEMS
      ? [`${where} has more than ${MAX_TODO_ITEMS} items`]
      : []),
    ...rows.flatMap(({ text, completedAt }) => [
      ...(text === undefined ? [`${where} has an item without text`] : []),
      ...checkTimestamp(where, completedAt, asOf),
    ]),
    ...duplicates(texts).map(
      (text) => `${where} lists the item "${text}" more than once`,
    ),
  ];
}

type FieldCheck = (where: string, fields: Row) => string[];

/** One addition against the fields the record holds when it is made. */
function checkAddition(
  where: string,
  addition: RecordAddition,
  shape: RecordShape,
  current: Row,
  checkFields: FieldCheck,
): string[] {
  const by = `${where} addition by ${addition.author}`;
  const added = Object.entries(addition.fields ?? {});
  const problems: string[] = [];
  if (added.length === 0 && !addition.rows?.length) {
    problems.push(`${by} changes nothing`);
  } else if (addition.fields && added.length === 0) {
    problems.push(`${by} lists no fields; leave fields out`);
  }
  return [
    ...problems,
    ...checkValues(by, addition.fields ?? {}, shape.fields, "field"),
    ...checkFields(by, addition.fields ?? {}),
    ...checkRows(by, addition.rows, shape),
    ...added
      .filter(([key]) => shape.title.includes(key))
      .map(([key]) => `${by} changes ${key}, which titles the record`),
    // tearleads skips a field that already holds the value.
    ...added
      .filter(([key, value]) => current[key] === value)
      .map(([key]) => `${by} sets ${key} to the value it already has`),
  ];
}

/** The kind's own rules over the record once every addition is in. */
function checkOutcome(
  where: string,
  record: SharedRecord,
  fields: Row,
  rows: readonly Row[],
  asOf: string,
): string[] {
  switch (record.kind) {
    case "insurance_policy":
      return checkPolicyDates(where, fields);
    case "blood_pressure":
      return checkReadings(where, rows, asOf);
    case "todo_list":
      return checkTodoItems(where, rows, asOf);
  }
}

/**
 * One record: its ID, the kind's fields and cells, who may add to it, and the
 * kind's own rules over the record as it ends up once every addition is in.
 */
function checkRecord(
  folder: SharedFolder,
  record: SharedRecord,
  writers: ReadonlySet<string>,
  asOf: string,
): string[] {
  const where = `record ${record.id}`;
  const shape = RECORD_SHAPES[record.kind];
  if (!shape) return [`${where} has an unknown kind ${record.kind}`];
  const checkFields: FieldCheck =
    record.kind === "insurance_policy" ? checkPolicyFields : () => [];
  const problems = [
    ...(ID_PATTERN.test(record.id) ? [] : [`${where} has an invalid ID`]),
    ...shape.title
      .filter((title) => !record.fields[title]?.trim())
      .map((title) => `${where} needs the owner to set ${title}`),
    ...checkValues(where, record.fields, shape.fields, "field"),
    ...checkFields(where, record.fields),
    ...checkRows(where, record.rows, shape),
  ];
  const fields: Record<string, string> = { ...record.fields };
  const rows: Row[] = [...(record.rows ?? [])];
  for (const addition of record.additions) {
    if (!writers.has(addition.author)) {
      problems.push(
        `${where}: ${addition.author} cannot write in ${folder.name}`,
      );
    }
    problems.push(
      ...checkAddition(where, addition, shape, fields, checkFields),
    );
    Object.assign(fields, addition.fields);
    rows.push(...(addition.rows ?? []));
  }
  return [...problems, ...checkOutcome(where, record, fields, rows, asOf)];
}

/** A folder's records; `writers` are the members of groups that can write. */
export function checkFolderRecords(
  folder: SharedFolder,
  writers: ReadonlySet<string>,
  asOf: string,
): string[] {
  return (folder.records ?? []).flatMap((record) =>
    checkRecord(folder, record, writers, asOf),
  );
}

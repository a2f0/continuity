import { compareDates, isIsoDate } from "../dates";
import type { SeededPdf } from "../pdfTypes";
import type {
  PersonalRecord,
  RecordAddition,
  SharedFolder,
  SharedRecord,
  SharedRecordKind,
  World,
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

/** The tearleads fields and row cells each structured record kind may carry. */
const RECORD_SHAPES: Readonly<Record<SharedRecordKind, RecordShape>> = {
  insurance_policy: {
    title: ["insurer", "policyType"],
    fields: [
      "policyType",
      "insurer",
      "planName",
      "policyNumber",
      "memberId",
      "groupNumber",
      "rxBin",
      "rxPcn",
      "rxGroup",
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
    cells: [
      "id",
      "parentRef",
      "text",
      "completedAt",
      "dueDate",
      "dueOffsetDays",
      "assigneeContact",
      "priority",
      "repeat",
      "lastCompletedAt",
      "notes",
    ],
  },
  license: {
    title: ["jurisdiction", "licenseType"],
    fields: [
      "licenseType",
      "holderName",
      "jurisdiction",
      "issuer",
      "licenseNumber",
      "customerId",
      "residency",
      "privileges",
      "restrictions",
      "issueDate",
      "expirationDate",
    ],
    cells: [],
  },
  eyeglass_prescription: {
    title: ["patientName", "issueDate"],
    fields: [
      "patientName",
      "prescriber",
      "issueDate",
      "expirationDate",
      "rightSphere",
      "rightCylinder",
      "rightAxis",
      "rightAdd",
      "rightPrism",
      "leftSphere",
      "leftCylinder",
      "leftAxis",
      "leftAdd",
      "leftPrism",
      "pupillaryDistance",
    ],
    cells: [],
  },
  medication: {
    title: ["medicationName"],
    fields: [
      "medicationName",
      "strength",
      "dosageForm",
      "directions",
      "patientName",
      "prescriber",
      "pharmacy",
      "prescriptionNumber",
      "startDate",
      "endDate",
    ],
    cells: ["takenAt", "dose", "notes"],
  },
};

const INSURANCE_POLICY_TYPES: readonly string[] = [
  "health",
  "dental",
  "vision",
  "auto",
  "home",
  "renters",
  "life",
];

const LICENSE_TYPES: readonly string[] = [
  "hunting",
  "fishing",
  "hunting_fishing",
  "trapping",
  "hunter_education",
  "firearm",
  "concealed_carry",
  "boating",
  "other",
];

const RESIDENCY_VALUES: readonly string[] = ["resident", "nonresident"];
const TODO_PRIORITIES: readonly string[] = ["low", "medium", "high"];
const TODO_REPEATS: readonly string[] = [
  "daily",
  "weekdays",
  "weekly",
  "monthly",
  "yearly",
];

// tearleads orders to-do items by one base-62 digit each, and a key may not
// end in the zero digit (`src/export/sharedRecords.ts`).
const MAX_TODO_ITEMS = 61;

// 555-0100 through 555-0199 is the NANP range reserved for fiction.
const PHONE_PATTERN = /^\(\d{3}\) 555-01\d{2}$/;
const RX_BIN_PATTERN = /^\d{6}$/;
const LOCAL_MINUTE_PATTERN = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;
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

function checkDatePair(
  where: string,
  startDate: string | undefined,
  endDate: string | undefined,
  message: string,
): string[] {
  return startDate &&
    endDate &&
    isIsoDate(startDate) &&
    isIsoDate(endDate) &&
    compareDates(endDate, startDate) < 0
    ? [`${where} ${message}`]
    : [];
}

function checkDates(
  where: string,
  entries: readonly (readonly [string, string | undefined])[],
): string[] {
  return entries.flatMap(([name, date]) =>
    date !== undefined && !isIsoDate(date)
      ? [`${where} ${name} ${date} is not a calendar date`]
      : [],
  );
}

function checkPolicyFields(where: string, fields: Row): string[] {
  const problems: string[] = [];
  const { policyType, effectiveDate, expirationDate, agentPhone, rxBin } =
    fields;
  if (
    policyType !== undefined &&
    !INSURANCE_POLICY_TYPES.includes(policyType)
  ) {
    problems.push(`${where} has an unknown policyType ${policyType}`);
  }
  problems.push(
    ...checkDates(where, [
      ["effectiveDate", effectiveDate],
      ["expirationDate", expirationDate],
    ]),
  );
  if (agentPhone !== undefined && !PHONE_PATTERN.test(agentPhone)) {
    problems.push(
      `${where} agentPhone ${agentPhone} must be "(NPA) 555-01XX" (reserved for fiction)`,
    );
  }
  if (rxBin !== undefined && !RX_BIN_PATTERN.test(rxBin)) {
    problems.push(`${where} rxBin ${rxBin} must be 6 digits`);
  }
  return problems;
}

function checkLicenseFields(where: string, fields: Row): string[] {
  const problems: string[] = [];
  const { licenseType, residency, issueDate, expirationDate } = fields;
  if (licenseType !== undefined && !LICENSE_TYPES.includes(licenseType)) {
    problems.push(`${where} has an unknown licenseType ${licenseType}`);
  }
  if (residency !== undefined && !RESIDENCY_VALUES.includes(residency)) {
    problems.push(`${where} has an unknown residency ${residency}`);
  }
  problems.push(
    ...checkDates(where, [
      ["issueDate", issueDate],
      ["expirationDate", expirationDate],
    ]),
  );
  return problems;
}

function checkPrescriptionFields(where: string, fields: Row): string[] {
  const { issueDate, expirationDate } = fields;
  return checkDates(where, [
    ["issueDate", issueDate],
    ["expirationDate", expirationDate],
  ]);
}

function checkMedicationFields(where: string, fields: Row): string[] {
  const { startDate, endDate } = fields;
  return checkDates(where, [
    ["startDate", startDate],
    ["endDate", endDate],
  ]);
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

function checkMedicationDoses(
  where: string,
  rows: readonly Row[],
  asOf: string,
): string[] {
  const times = rows.flatMap(({ takenAt }) => takenAt ?? []);
  return [
    ...rows.flatMap(({ takenAt }) => {
      if (takenAt === undefined) return [`${where} has a dose without takenAt`];
      if (
        !LOCAL_MINUTE_PATTERN.test(takenAt) ||
        !isIsoDate(takenAt.slice(0, 10))
      ) {
        return [`${where} has an invalid takenAt ${takenAt}`];
      }
      return takenAt.slice(0, 10) > asOf
        ? [`${where} has a future takenAt ${takenAt}`]
        : [];
    }),
    ...duplicates(times).map(
      (time) => `${where} has more than one dose at ${time}`,
    ),
  ];
}

const OFFSET_DAYS_PATTERN = /^-?\d+$/u;

function checkTodoRowMetadata(
  where: string,
  row: Row,
  asOf: string,
  allowedAssignees: ReadonlySet<string>,
): string[] {
  const {
    id,
    text,
    completedAt,
    dueDate,
    dueOffsetDays,
    assigneeContact,
    priority,
    repeat,
    lastCompletedAt,
  } = row;
  const problems: string[] = [
    ...(text === undefined ? [`${where} has an item without text`] : []),
    ...checkTimestamp(where, completedAt, asOf),
    ...checkTimestamp(where, lastCompletedAt, asOf),
  ];
  if (id !== undefined && !ID_PATTERN.test(id)) {
    problems.push(`${where} has an invalid row id ${id}`);
  }
  if (dueDate !== undefined && !isIsoDate(dueDate)) {
    problems.push(`${where} has an invalid dueDate ${dueDate}`);
  }
  if (dueOffsetDays !== undefined) {
    const parsed = Number(dueOffsetDays);
    if (
      !OFFSET_DAYS_PATTERN.test(dueOffsetDays) ||
      !Number.isInteger(parsed) ||
      parsed < -365 ||
      parsed > 365
    ) {
      problems.push(`${where} has an invalid dueOffsetDays ${dueOffsetDays}`);
    }
    if (dueDate !== undefined) {
      problems.push(`${where} sets both dueDate and dueOffsetDays`);
    }
  }
  if (assigneeContact !== undefined && !allowedAssignees.has(assigneeContact)) {
    problems.push(`${where} has an unknown assigneeContact ${assigneeContact}`);
  }
  if (priority !== undefined && !TODO_PRIORITIES.includes(priority)) {
    problems.push(`${where} has an unknown priority ${priority}`);
  }
  if (repeat !== undefined && !TODO_REPEATS.includes(repeat)) {
    problems.push(`${where} has an unknown repeat ${repeat}`);
  }
  return problems;
}

function checkTodoHierarchy(where: string, rows: readonly Row[]): string[] {
  const problems: string[] = [];
  const seenIds = new Set<string>();
  const topLevelIds = new Set<string>();
  for (const row of rows) {
    const { id, parentRef } = row;
    if (parentRef !== undefined) {
      if (!seenIds.has(parentRef)) {
        problems.push(
          `${where} parentRef ${parentRef} does not match an earlier item`,
        );
      } else if (!topLevelIds.has(parentRef)) {
        problems.push(
          `${where} parentRef ${parentRef} cannot nest under a subtask`,
        );
      }
    }
    if (id !== undefined) {
      if (seenIds.has(id)) {
        problems.push(`${where} uses row id ${id} more than once`);
      } else {
        seenIds.add(id);
        if (parentRef === undefined) topLevelIds.add(id);
      }
    }
  }
  return problems;
}

function checkTodoItems(
  where: string,
  rows: readonly Row[],
  asOf: string,
  allowedAssignees: ReadonlySet<string>,
): string[] {
  const texts = rows.flatMap(({ text }) => text ?? []);
  return [
    ...(rows.length > MAX_TODO_ITEMS
      ? [`${where} has more than ${MAX_TODO_ITEMS} items`]
      : []),
    ...rows.flatMap((row) =>
      checkTodoRowMetadata(where, row, asOf, allowedAssignees),
    ),
    ...checkTodoHierarchy(where, rows),
    ...duplicates(texts).map(
      (text) => `${where} lists the item "${text}" more than once`,
    ),
  ];
}

type FieldCheck = (where: string, fields: Row) => string[];

function fieldCheckFor(kind: SharedRecordKind): FieldCheck {
  switch (kind) {
    case "insurance_policy":
      return checkPolicyFields;
    case "license":
      return checkLicenseFields;
    case "eyeglass_prescription":
      return checkPrescriptionFields;
    case "medication":
      return checkMedicationFields;
    default:
      return () => [];
  }
}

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
  kind: SharedRecordKind,
  fields: Row,
  rows: readonly Row[],
  asOf: string,
  allowedAssignees: ReadonlySet<string>,
): string[] {
  const { effectiveDate, expirationDate, issueDate, startDate, endDate } =
    fields;
  switch (kind) {
    case "insurance_policy":
      return checkDatePair(
        where,
        effectiveDate,
        expirationDate,
        "expires before it takes effect",
      );
    case "license":
    case "eyeglass_prescription":
      return checkDatePair(
        where,
        issueDate,
        expirationDate,
        "expires before it was issued",
      );
    case "medication":
      return [
        ...checkDatePair(where, startDate, endDate, "ends before it starts"),
        ...checkMedicationDoses(where, rows, asOf),
      ];
    case "blood_pressure":
      return checkReadings(where, rows, asOf);
    case "todo_list":
      return checkTodoItems(where, rows, asOf, allowedAssignees);
  }
}

function checkRecordBase(record: PersonalRecord): {
  readonly problems: string[];
  readonly shape: RecordShape | undefined;
  readonly checkFields: FieldCheck;
} {
  const where = `record ${record.id}`;
  const shape = RECORD_SHAPES[record.kind];
  if (!shape) {
    return {
      problems: [`${where} has an unknown kind ${record.kind}`],
      shape: undefined,
      checkFields: () => [],
    };
  }
  const checkFields = fieldCheckFor(record.kind);
  const problems = [
    ...(ID_PATTERN.test(record.id) ? [] : [`${where} has an invalid ID`]),
    ...shape.title
      .filter((title) => !record.fields[title]?.trim())
      .map((title) => `${where} needs the owner to set ${title}`),
    ...checkValues(where, record.fields, shape.fields, "field"),
    ...checkFields(where, record.fields),
    ...checkRows(where, record.rows, shape),
  ];
  return { problems, shape, checkFields };
}

const RECORD_PDF_KIND: Partial<Record<SharedRecordKind, SeededPdf["kind"]>> = {
  insurance_policy: "insurance_declarations",
  license: "license_certificate",
  medication: "pharmacy_prescription",
};

function checkRecordPdfAttachments(
  world: World,
  record: PersonalRecord,
  pdfIds: readonly string[],
): string[] {
  const where = `record ${record.id}`;
  const expectedPdfKind = RECORD_PDF_KIND[record.kind];
  if (!expectedPdfKind) {
    return [`${where}: PDF attachments are unsupported for ${record.kind}`];
  }
  const problems: string[] = [];
  if (record.kind === "medication" && pdfIds.length > 1) {
    problems.push(`${where}: medication supports at most one prescription PDF`);
  }
  problems.push(
    ...duplicates(pdfIds).map(
      (id) => `${where}: duplicate PDF attachment ${id}`,
    ),
  );
  for (const pdfId of pdfIds) {
    const pdf = world.device.pdfs.find((item) => item.id === pdfId);
    if (!pdf || pdf.kind !== expectedPdfKind) {
      problems.push(`${where}: unknown ${expectedPdfKind} PDF ${pdfId}`);
    } else if ("recordId" in pdf && pdf.recordId !== record.id) {
      problems.push(`${where}: PDF ${pdfId} belongs to record ${pdf.recordId}`);
    }
  }
  return problems;
}

const INSURANCE_CARD_TYPES = new Set(["health", "dental", "vision", "auto"]);
const LICENSE_CARD_TYPES = new Set(["boating", "fishing"]);

function checkRequiredCardFields(
  where: string,
  fields: Readonly<Record<string, string>>,
  keys: readonly string[],
): string[] {
  const missing = keys.filter((key) => !fields[key]?.trim());
  return missing.length > 0
    ? [
        `${where}: card/label attachment is missing required fields: ${missing.join(", ")}`,
      ]
    : [];
}

function checkRecordCardAttachment(
  where: string,
  record: PersonalRecord,
  fields: Readonly<Record<string, string>>,
): string[] {
  if (record.kind === "insurance_policy") {
    const { policyType } = fields;
    if (!policyType || !INSURANCE_CARD_TYPES.has(policyType)) {
      return [
        `${where}: cards attachment is unsupported for insurance policyType ${policyType ?? "(missing)"}`,
      ];
    }
    const base = [
      "insurer",
      "policyNumber",
      "policyholder",
      "effectiveDate",
      "expirationDate",
    ];
    return checkRequiredCardFields(
      where,
      fields,
      policyType === "auto" ? base : [...base, "memberId"],
    );
  }
  if (record.kind === "license") {
    const { licenseType } = fields;
    if (!licenseType || !LICENSE_CARD_TYPES.has(licenseType)) {
      return [
        `${where}: cards attachment is unsupported for licenseType ${licenseType ?? "(missing)"}`,
      ];
    }
    return checkRequiredCardFields(where, fields, [
      "holderName",
      "issuer",
      "licenseNumber",
      "issueDate",
      "expirationDate",
    ]);
  }
  return [`${where}: cards attachment is unsupported for ${record.kind}`];
}

function checkRecordAttachments(
  world: World,
  record: PersonalRecord,
  fields: Readonly<Record<string, string>>,
): string[] {
  const { attachments } = record;
  if (!attachments) return [];
  const where = `record ${record.id}`;
  const problems: string[] = [];
  if (attachments.cards) {
    problems.push(...checkRecordCardAttachment(where, record, fields));
  }
  if (attachments.label) {
    if (record.kind !== "medication") {
      problems.push(
        `${where}: label attachment is unsupported for ${record.kind}`,
      );
    } else {
      problems.push(
        ...checkRequiredCardFields(where, fields, [
          "medicationName",
          "strength",
          "directions",
          "patientName",
          "pharmacy",
          "prescriptionNumber",
        ]),
      );
    }
  }
  if (attachments.pdfs === undefined) return problems;
  if (attachments.pdfs.length === 0) {
    problems.push(`${where}: attachments.pdfs is empty; leave it out`);
    return problems;
  }
  return [
    ...problems,
    ...checkRecordPdfAttachments(world, record, attachments.pdfs),
  ];
}

/** Personal root records (no collaborator additions). */
export function checkPersonalRecords(world: World): string[] {
  const ownerOnly = new Set([world.device.owner]);
  return (world.device.records ?? []).flatMap((record) => {
    const where = `record ${record.id}`;
    const { problems, shape } = checkRecordBase(record);
    if (!shape) return problems;
    return [
      ...problems,
      ...checkRecordAttachments(world, record, record.fields),
      ...checkOutcome(
        where,
        record.kind,
        record.fields,
        record.rows ?? [],
        world.asOf,
        ownerOnly,
      ),
    ];
  });
}

/**
 * One folder record: its ID, the kind's fields and cells, who may add to it,
 * and the kind's own rules over the record once every addition is in.
 */
function checkRecord(
  world: World,
  folder: SharedFolder,
  record: SharedRecord,
  writers: ReadonlySet<string>,
  asOf: string,
): string[] {
  const where = `record ${record.id}`;
  const { problems, shape, checkFields } = checkRecordBase(record);
  if (!shape) return problems;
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
  const allowedAssignees = new Set([world.device.owner, ...writers]);
  return [
    ...problems,
    ...checkRecordAttachments(world, record, fields),
    ...checkOutcome(where, record.kind, fields, rows, asOf, allowedAssignees),
  ];
}

/** A folder's records; `writers` are the members of groups that can write. */
export function checkFolderRecords(
  world: World,
  folder: SharedFolder,
  writers: ReadonlySet<string>,
  asOf: string,
): string[] {
  return (folder.records ?? []).flatMap((record) =>
    checkRecord(world, folder, record, writers, asOf),
  );
}

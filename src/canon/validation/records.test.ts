import { expect, test } from "bun:test";
import { world } from "../../../canon/world";
import type { SharedFolder, SharedRecord, World } from "../types";
import { validateWorld } from "../validate";

const [firstFolder] = world.device.tearleads.folders;
if (!firstFolder) throw new Error("The canon has no shared folder.");
const family: SharedFolder = firstFolder;

function withRecords(
  records: readonly SharedRecord[],
  folder: Partial<SharedFolder> = {},
): World {
  return {
    ...world,
    device: {
      ...world.device,
      notes: world.device.notes.filter(
        (note) =>
          note.id !== "sunday-dinner" &&
          note.id !== "cascadia-coast-trip-guide",
      ),
      pdfs: [],
      records: [],
      household: { ...world.device.household, vehicles: [] },
      tearleads: {
        ...world.device.tearleads,
        folders: [
          {
            ...family,
            notes: [],
            pdfs: [],
            calendars: [],
            folders: [],
            ...folder,
            records,
          },
        ],
      },
    },
  };
}

const policy: SharedRecord = {
  id: "home-insurance",
  kind: "insurance_policy",
  fields: { policyType: "home", insurer: "Cedar Hollow Mutual" },
  additions: [{ author: "rosa-reyes", fields: { policyNumber: "CHM-1" } }],
};

const readings: SharedRecord = {
  id: "readings",
  kind: "blood_pressure",
  fields: { trackerName: "Dad's Blood Pressure" },
  rows: [
    {
      measuredAt: "2026-09-08T10:15:00-07:00",
      systolic: "138",
      diastolic: "86",
      pulse: "74",
    },
  ],
  additions: [],
};

const todo: SharedRecord = {
  id: "porch",
  kind: "todo_list",
  fields: { listName: "Porch railing" },
  rows: [{ text: "Order rails" }],
  additions: [],
};

test("the canon's shared records are valid, with several authors each", () => {
  expect(validateWorld(world)).toEqual([]);
  const records = world.device.tearleads.folders.flatMap(
    (folder) => folder.records ?? [],
  );
  expect(records.map(({ kind }) => kind).sort()).toEqual([
    "blood_pressure",
    "insurance_policy",
    "license",
    "todo_list",
    "todo_list",
    "todo_list",
  ]);
  for (const record of records.filter(
    (item) =>
      item.id !== "daniel-teaching-credential" &&
      item.id !== "q4-launch-checklist" &&
      item.id !== "porch-millwork-prep",
  )) {
    const authors = new Set(record.additions.map(({ author }) => author));
    expect(authors.size).toBeGreaterThanOrEqual(2);
  }
});

test("records need a known kind, a plain unique ID, and a title from the owner", () => {
  expect(
    validateWorld(
      withRecords([
        { ...policy, id: "Home Insurance", fields: { policyType: "home" } },
        { ...todo, kind: "spreadsheet" as "todo_list" },
        todo,
        todo,
      ]),
    ),
  ).toEqual([
    'record ID "porch" is used more than once',
    "record Home Insurance has an invalid ID",
    "record Home Insurance needs the owner to set insurer",
    "record porch has an unknown kind spreadsheet",
  ]);
});

test("records carry only their kind's fields and cells, never blank", () => {
  expect(
    validateWorld(
      withRecords([
        {
          ...policy,
          fields: { ...policy.fields, vin: "1", planName: " " },
          rows: [{ text: "a row" }],
        },
        { ...todo, rows: [] },
        {
          ...todo,
          id: "errands",
          rows: [{}, { text: "Stain", assignee: "Maya", notes: "" }],
        },
      ]),
    ),
  ).toEqual([
    "record home-insurance has an unknown field vin",
    "record home-insurance has a blank field planName",
    "record home-insurance cannot have rows",
    "record porch lists no rows; leave rows out",
    "record errands has an empty row",
    "record errands has an unknown cell assignee",
    "record errands has a blank cell notes",
    "record errands has an item without text",
  ]);
});

test("only members of a writing group add to a record, and each adds something new", () => {
  const additions: SharedRecord["additions"] = [
    { author: "priya-natarajan", fields: { policyNumber: "CHM-1" } },
    { author: "rosa-reyes" },
    { author: "carlos-reyes", fields: { policyNumber: "CHM-1" } },
  ];
  expect(validateWorld(withRecords([{ ...policy, additions }]))).toEqual([
    "record home-insurance: priya-natarajan cannot write in Family",
    "record home-insurance addition by rosa-reyes changes nothing",
    "record home-insurance addition by carlos-reyes sets policyNumber to the value it already has",
  ]);
  expect(
    validateWorld(
      withRecords([policy], {
        grants: [{ group: "Family", access: "read" }],
      }),
    ),
  ).toEqual(["record home-insurance: rosa-reyes cannot write in Family"]);
});

test("an insurance policy keeps a known type, real dates in order, and a fictional phone", () => {
  expect(
    validateWorld(
      withRecords([
        {
          ...policy,
          fields: { ...policy.fields, policyType: "pet" },
          additions: [
            {
              author: "rosa-reyes",
              fields: {
                effectiveDate: "July 1",
                agentPhone: "(360) 867-5309",
              },
            },
            // A later value does not excuse the one it replaces: the seed
            // still writes both.
            {
              author: "carlos-reyes",
              fields: {
                effectiveDate: "2026-07-01",
                agentPhone: "(360) 555-0164",
              },
            },
          ],
        },
      ]),
    ),
  ).toEqual([
    "record home-insurance has an unknown policyType pet",
    "record home-insurance addition by rosa-reyes effectiveDate July 1 is not a calendar date",
    'record home-insurance addition by rosa-reyes agentPhone (360) 867-5309 must be "(NPA) 555-01XX" (reserved for fiction)',
  ]);
  expect(
    validateWorld(
      withRecords([
        {
          ...policy,
          additions: [
            { author: "rosa-reyes", fields: { effectiveDate: "2026-07-01" } },
            {
              author: "carlos-reyes",
              fields: { expirationDate: "2026-06-30" },
            },
          ],
        },
      ]),
    ),
  ).toEqual(["record home-insurance expires before it takes effect"]);
});

test("the owner sets what titles a record, and no addition changes it", () => {
  expect(
    validateWorld(
      withRecords([
        {
          ...policy,
          fields: { insurer: "Cedar Hollow Mutual" },
          additions: [
            { author: "rosa-reyes", fields: { policyType: "home" } },
            { author: "carlos-reyes", fields: { insurer: "Juniper Mutual" } },
          ],
        },
        {
          ...todo,
          additions: [
            { author: "theo-reyes", fields: { listName: "Porch" } },
            { author: "rosa-reyes", fields: {}, rows: [{ text: "Stain" }] },
          ],
        },
      ]),
    ),
  ).toEqual([
    "record home-insurance needs the owner to set policyType",
    "record home-insurance addition by rosa-reyes changes policyType, which titles the record",
    "record home-insurance addition by carlos-reyes changes insurer, which titles the record",
    "record porch addition by theo-reyes changes listName, which titles the record",
    "record porch addition by rosa-reyes lists no fields; leave fields out",
  ]);
});

test("a to-do list holds no more items than tearleads' order keys reach", () => {
  const rows = Array.from({ length: 62 }, (_, index) => ({
    text: `Item ${index}`,
  }));
  expect(validateWorld(withRecords([{ ...todo, rows }]))).toEqual([
    "record porch has more than 61 items",
  ]);
  expect(
    validateWorld(withRecords([{ ...todo, rows: rows.slice(0, 61) }])),
  ).toEqual([]);
});

test("readings are dated once each, not in the future, with plausible values", () => {
  const [reading] = readings.rows ?? [];
  if (!reading) throw new Error("Missing the fixture reading.");
  expect(
    validateWorld(
      withRecords([
        {
          ...readings,
          additions: [
            {
              author: "carlos-reyes",
              rows: [
                reading,
                { ...reading, measuredAt: "2026-12-01T07:00:00-08:00" },
                { ...reading, measuredAt: "yesterday" },
                { systolic: "80", diastolic: "120", pulse: "70" },
              ],
            },
          ],
        },
      ]),
    ),
  ).toEqual([
    "record readings has a future timestamp 2026-12-01T07:00:00-08:00",
    "record readings has an invalid timestamp yesterday",
    "record readings has a reading without measuredAt",
    "record readings has an invalid blood pressure reading",
    "record readings has more than one reading at 2026-09-08T10:15:00-07:00",
  ]);
});

test("to-do items are named once each and completed by the story's today", () => {
  expect(
    validateWorld(
      withRecords([
        {
          ...todo,
          additions: [
            {
              author: "theo-reyes",
              rows: [
                { text: "Order rails" },
                { text: "Stain", completedAt: "2026-10-02T09:00:00-07:00" },
                { text: "Sand", completedAt: "2026-09-30" },
              ],
            },
          ],
        },
      ]),
    ),
  ).toEqual([
    "record porch has a future timestamp 2026-10-02T09:00:00-07:00",
    "record porch has an invalid timestamp 2026-09-30",
    'record porch lists the item "Order rails" more than once',
  ]);
});

test("insurance rxBin, license types/residency, prescriptions, medications, and todo metadata reject invalid values", () => {
  expect(
    validateWorld(
      withRecords([
        {
          ...policy,
          fields: { ...policy.fields, policyType: "health", rxBin: "1234" },
          additions: [],
        },
        {
          id: "bad-license",
          kind: "license",
          fields: {
            licenseType: "spacecraft",
            jurisdiction: "Cascadia",
            residency: "visitor",
            issueDate: "2026-08-01",
            expirationDate: "2026-07-01",
          },
          additions: [],
        },
        {
          id: "bad-rx",
          kind: "eyeglass_prescription",
          fields: {
            patientName: "Maya Reyes",
            issueDate: "2026-08-01",
            expirationDate: "2026-07-01",
          },
          additions: [],
        },
        {
          id: "bad-med",
          kind: "medication",
          fields: {
            medicationName: "Cetirizine",
            startDate: "2026-08-01",
            endDate: "2026-07-01",
          },
          rows: [
            { takenAt: "2026-09-25T08:00", dose: "10 mg" },
            { takenAt: "2026-09-25T08:00", dose: "10 mg" },
            { takenAt: "2026-10-05T08:00", dose: "10 mg" },
            { takenAt: "yesterday", dose: "10 mg" },
            { dose: "10 mg" },
          ],
          additions: [],
        },
        {
          ...todo,
          id: "bad-todo-meta",
          rows: [
            {
              text: "Check filter",
              priority: "urgent",
              repeat: "hourly",
              dueDate: "next-friday",
              lastCompletedAt: "2026-10-05T09:00:00-07:00",
            },
          ],
        },
      ]),
    ),
  ).toEqual([
    "record home-insurance rxBin 1234 must be 6 digits",
    "record bad-license has an unknown licenseType spacecraft",
    "record bad-license has an unknown residency visitor",
    "record bad-license expires before it was issued",
    "record bad-rx expires before it was issued",
    "record bad-med ends before it starts",
    "record bad-med has a future takenAt 2026-10-05T08:00",
    "record bad-med has an invalid takenAt yesterday",
    "record bad-med has a dose without takenAt",
    "record bad-med has more than one dose at 2026-09-25T08:00",
    "record bad-todo-meta has a future timestamp 2026-10-05T09:00:00-07:00",
    "record bad-todo-meta has an invalid dueDate next-friday",
    "record bad-todo-meta has an unknown priority urgent",
    "record bad-todo-meta has an unknown repeat hourly",
  ]);
});

test("record attachments validate supported kinds, non-empty PDFs, single medication prescription, and matching PDF owners", () => {
  const healthPdf = world.device.pdfs.find(
    (pdf) => pdf.id === "cascadia-sound-health-benefits-2026",
  );
  const rxPdf = world.device.pdfs.find(
    (pdf) => pdf.id === "maya-cetirizine-rx-2026",
  );
  if (!healthPdf || !rxPdf) throw new Error("Missing PDF fixtures");
  const problems = validateWorld({
    ...world,
    device: {
      ...withRecords([]).device,
      pdfs: [healthPdf, rxPdf],
      tearleads: {
        ...world.device.tearleads,
        folders: [
          {
            ...family,
            notes: [],
            pdfs: [],
            folders: [],
            records: [
              {
                ...todo,
                attachments: { cards: true, label: true, pdfs: ["nope"] },
              },
              {
                ...policy,
                attachments: { cards: true, pdfs: [] },
              },
              {
                id: "other-lic",
                kind: "license",
                fields: {
                  licenseType: "other",
                  jurisdiction: "Cascadia",
                  issueDate: "2024-01-01",
                  expirationDate: "2028-01-01",
                },
                attachments: { cards: true },
                additions: [],
              },
              {
                id: "hunting-lic",
                kind: "license",
                fields: {
                  licenseType: "hunting",
                  jurisdiction: "Cascadia",
                  issueDate: "2024-01-01",
                  expirationDate: "2028-01-01",
                },
                attachments: { cards: true },
                additions: [],
              },
              {
                id: "dup-med",
                kind: "medication",
                fields: { medicationName: "Cetirizine" },
                attachments: { pdfs: [rxPdf.id, rxPdf.id] },
                additions: [],
              },
            ],
          },
        ],
      },
    },
  });
  expect(problems).toEqual(
    expect.arrayContaining([
      "record porch: cards attachment is unsupported for todo_list",
      "record porch: label attachment is unsupported for todo_list",
      "record porch: PDF attachments are unsupported for todo_list",
      "record home-insurance: cards attachment is unsupported for insurance policyType home",
      "record home-insurance: attachments.pdfs is empty; leave it out",
      "record other-lic: cards attachment is unsupported for licenseType other",
      "record hunting-lic: cards attachment is unsupported for licenseType hunting",
      "record dup-med: medication supports at most one prescription PDF",
      `record dup-med: duplicate PDF attachment ${rxPdf.id}`,
      `record dup-med: PDF ${rxPdf.id} belongs to record maya-cetirizine`,
    ]),
  );

  const missingCardFields = validateWorld(
    withRecords([
      {
        id: "health-no-member",
        kind: "insurance_policy",
        fields: {
          policyType: "health",
          insurer: "Cascadia Sound",
          policyholder: "Maya Elena Reyes",
        },
        attachments: { cards: true },
        additions: [],
      },
      {
        id: "auto-ok-without-member",
        kind: "insurance_policy",
        fields: {
          policyType: "auto",
          insurer: "Cedar Hollow Mutual",
          policyNumber: "CHM-AU-1",
          policyholder: "Maya Elena Reyes",
          effectiveDate: "2026-01-01",
          expirationDate: "2027-01-01",
        },
        attachments: { cards: true },
        additions: [],
      },
      {
        id: "auto-missing-number",
        kind: "insurance_policy",
        fields: {
          policyType: "auto",
          insurer: "Cedar Hollow Mutual",
          policyholder: "Maya Elena Reyes",
        },
        attachments: { cards: true },
        additions: [],
      },
      {
        id: "fishing-missing-fields",
        kind: "license",
        fields: {
          licenseType: "fishing",
          jurisdiction: "Cascadia",
        },
        attachments: { cards: true },
        additions: [],
      },
      {
        id: "med-missing-fields",
        kind: "medication",
        fields: {
          medicationName: "Cetirizine",
        },
        attachments: { label: true },
        additions: [],
      },
    ]),
  );
  expect(missingCardFields).toEqual([
    "record health-no-member: card/label attachment is missing required fields: policyNumber, effectiveDate, expirationDate, memberId",
    "record auto-missing-number: card/label attachment is missing required fields: policyNumber, effectiveDate, expirationDate",
    "record fishing-missing-fields: card/label attachment is missing required fields: holderName, issuer, licenseNumber, issueDate, expirationDate",
    "record med-missing-fields: card/label attachment is missing required fields: strength, directions, patientName, pharmacy, prescriptionNumber",
  ]);
});

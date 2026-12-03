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
      tearleads: {
        ...world.device.tearleads,
        folders: [{ ...family, notes: [], ...folder, records }],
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
    "todo_list",
  ]);
  for (const record of records) {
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
          rows: [{}, { text: "Stain", priority: "high", notes: "" }],
        },
      ]),
    ),
  ).toEqual([
    "record home-insurance has an unknown field vin",
    "record home-insurance has a blank field planName",
    "record home-insurance cannot have rows",
    "record porch lists no rows; leave rows out",
    "record errands has an empty row",
    "record errands has an unknown cell priority",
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
                effectiveDate: "2026-07-01",
                expirationDate: "2026-06-30",
                agentPhone: "(360) 867-5309",
              },
            },
            { author: "carlos-reyes", fields: { effectiveDate: "July 1" } },
          ],
        },
      ]),
    ),
  ).toEqual([
    "record home-insurance has an unknown policyType pet",
    "record home-insurance effectiveDate July 1 is not a calendar date",
    'record home-insurance agentPhone (360) 867-5309 must be "(NPA) 555-01XX" (reserved for fiction)',
  ]);
  expect(
    validateWorld(
      withRecords([
        {
          ...policy,
          additions: [
            {
              author: "rosa-reyes",
              fields: {
                effectiveDate: "2026-07-01",
                expirationDate: "2026-06-30",
              },
            },
          ],
        },
      ]),
    ),
  ).toEqual(["record home-insurance expires before it takes effect"]);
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

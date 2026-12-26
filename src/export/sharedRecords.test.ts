import { expect, test } from "bun:test";
import type { SharedRecord } from "../canon/types";
import { folderFileTitle, sharedRecordFile } from "./sharedRecords";

test("a to-do list's items take order keys through the owner's rows, then each member's", () => {
  const list: SharedRecord = {
    id: "porch",
    kind: "todo_list",
    fields: { listName: "Porch railing" },
    rows: [{ text: "Order rails" }, { text: "Book Sam" }],
    additions: [
      { author: "carlos-reyes", rows: [{ text: "Measure" }] },
      { author: "rosa-reyes", fields: { description: "Cedar" } },
      {
        author: "theo-reyes",
        rows: [{ text: "Sand", completedAt: "2026-09-27T09:30:00-07:00" }],
      },
    ],
  };
  expect(sharedRecordFile(list)).toEqual({
    id: "porch",
    kind: "todo_list",
    fields: { listName: "Porch railing" },
    attachments: [],
    rows: [
      { text: "Order rails", order: "1" },
      { text: "Book Sam", order: "2" },
    ],
    additions: [
      { author: "carlos-reyes", rows: [{ text: "Measure", order: "3" }] },
      { author: "rosa-reyes", fields: { description: "Cedar" } },
      {
        author: "theo-reyes",
        rows: [
          {
            text: "Sand",
            completedAt: "2026-09-27T09:30:00-07:00",
            order: "4",
          },
        ],
      },
    ],
  });
});

test("order keys are single base-62 digits that never end in zero, and run out loudly", () => {
  const rows = Array.from({ length: 61 }, (_, index) => ({
    text: `Item ${index}`,
  }));
  const list: SharedRecord = {
    id: "long",
    kind: "todo_list",
    fields: { listName: "Long" },
    rows,
    additions: [],
  };
  const keys = sharedRecordFile(list).rows?.map(({ order }) => order) ?? [];
  expect(new Set(keys).size).toBe(61);
  expect(keys.every((key) => /^[1-9A-Za-z]$/u.test(key ?? ""))).toBe(true);
  // tearleads compares keys as strings, in the order the items were listed.
  expect([...keys].sort()).toEqual(keys);
  expect(() =>
    sharedRecordFile({ ...list, rows: [...rows, { text: "One more" }] }),
  ).toThrow("Too many to-do items in long.");
});

test("other records keep their rows as written and leave out what they lack", () => {
  expect(
    sharedRecordFile({
      id: "home",
      kind: "insurance_policy",
      fields: { insurer: "Cedar Hollow Mutual" },
      additions: [],
    }),
  ).toEqual({
    id: "home",
    kind: "insurance_policy",
    fields: { insurer: "Cedar Hollow Mutual" },
    attachments: [],
  });
  const reading = { measuredAt: "2026-09-08T10:15:00-07:00", systolic: "138" };
  expect(
    sharedRecordFile({
      id: "bp",
      kind: "blood_pressure",
      fields: { trackerName: "Dad's Blood Pressure" },
      rows: [reading],
      additions: [{ author: "carlos-reyes", rows: [reading] }],
    }),
  ).toMatchObject({
    rows: [reading],
    additions: [{ author: "carlos-reyes", rows: [reading] }],
  });
});

test("a folder file's title is the one tearleads derives for its kind", () => {
  const file = (kind: string, fields: Record<string, string>) =>
    folderFileTitle({ kind, fields, attachments: [] });
  expect(
    file("insurance_policy", {
      insurer: "Cedar Hollow Mutual",
      policyType: "home",
    }),
  ).toBe("Cedar Hollow Mutual Home Insurance");
  expect(file("blood_pressure", { trackerName: "Dad's Blood Pressure" })).toBe(
    "Dad's Blood Pressure",
  );
  expect(file("todo_list", { listName: "Porch railing" })).toBe(
    "Porch railing",
  );
  expect(file("image", { fileName: "Dinner.jpg" })).toBe("Dinner.jpg");
});

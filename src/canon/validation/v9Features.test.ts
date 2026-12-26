import { describe, expect, test } from "bun:test";
import { world } from "../../../canon/world";
import type { SharedFolder, World } from "../types";
import { validateWorld } from "../validate";

const {
  trash: _trash,
  externalShares: _externalShares,
  ...baseTearleads
} = world.device.tearleads;

function minimalWorld(overrides: Partial<World["device"]["tearleads"]>): World {
  return {
    ...world,
    device: {
      ...world.device,
      notes: world.device.notes.filter(
        (n) => n.id !== "sunday-dinner" && n.id !== "cascadia-coast-trip-guide",
      ),
      pdfs: [],
      records: [],
      household: { ...world.device.household, vehicles: [] },
      tearleads: {
        ...baseTearleads,
        folders: [],
        ...overrides,
      },
    },
  };
}

describe("schema v9 canon validation", () => {
  test("validates folder icons, linkedDocuments, primaryDocument, and characterDocuments", () => {
    const folder: SharedFolder = {
      name: "Hub",
      icon: "theme:not-a-glyph",
      grants: [],
      notes: [{ id: "hub-note", text: "Title\nBody", additions: [] }],
      linkedDocuments: [
        "missing-doc",
        "hub-note",
        "rosa-reyes",
        "rosa-reyes",
        "maya-reyes-passport",
        "harborlight-component-matrix",
      ],
      primaryDocument: "unlinked-doc",
      characterDocuments: [
        { character: "maya-reyes", kind: "passport" },
        { character: "priya-natarajan", kind: "passport" },
        { character: "rosa-reyes", kind: "passport" },
        { character: "rosa-reyes", kind: "passport" },
      ],
    };
    const problems = validateWorld(
      minimalWorld({
        folders: [folder],
        externalShares: world.device.tearleads.externalShares ?? [],
      }),
    );
    expect(problems).toEqual(
      expect.arrayContaining([
        "folder Hub icon theme:not-a-glyph is not a known tearleads icon",
        "folder Hub characterDocument maya-reyes duplicates owner wallet",
        "folder Hub references passport that priya-natarajan does not hold",
        "folder Hub lists characterDocument rosa-reyes-passport more than once",
        "folder Hub links unknown document missing-doc",
        "folder Hub links document hub-note already owned in it",
        "folder Hub links document rosa-reyes more than once",
        "folder Hub links unknown document harborlight-component-matrix",
        "folder Hub primaryDocument unlinked-doc must be in the folder or linkedDocuments",
      ]),
    );
    // Owner wallet IDs are recognized as valid linkable targets.
    expect(problems).not.toContain(
      "folder Hub links unknown document maya-reyes-passport",
    );
  });

  test("rejects cross-kind linkable ID collisions", () => {
    const problems = validateWorld(
      minimalWorld({
        folders: [
          {
            name: "Collision",
            grants: [],
            notes: [{ id: "rosa-reyes", text: "Note\nBody", additions: [] }],
          },
        ],
      }),
    );
    expect(problems).toContain(
      'linkable document ID "rosa-reyes" collides across kinds',
    );
  });

  test("validates todo subtasks, duplicate row IDs, dueOffsetDays, and assigneeContact", () => {
    const problems = validateWorld(
      minimalWorld({
        folders: [
          {
            name: "Tasks",
            grants: [{ group: "Family", access: "write" }],
            notes: [],
            records: [
              {
                id: "bad-todos",
                kind: "todo_list",
                fields: { listName: "Bad todos" },
                rows: [
                  {
                    id: "top",
                    text: "Top task",
                    dueDate: "2026-10-10",
                    dueOffsetDays: "2",
                    assigneeContact: "priya-natarajan",
                  },
                  {
                    id: "top",
                    text: "Duplicate id task",
                  },
                  {
                    id: "sub",
                    parentRef: "top",
                    text: "Subtask",
                    dueOffsetDays: "999",
                  },
                  {
                    parentRef: "sub",
                    text: "Too deep",
                  },
                  {
                    parentRef: "missing",
                    text: "Orphan",
                  },
                ],
                additions: [],
              },
            ],
          },
        ],
      }),
    );
    expect(problems).toEqual(
      expect.arrayContaining([
        "record bad-todos sets both dueDate and dueOffsetDays",
        "record bad-todos has an unknown assigneeContact priya-natarajan",
        "record bad-todos uses row id top more than once",
        "record bad-todos has an invalid dueOffsetDays 999",
        "record bad-todos parentRef sub cannot nest under a subtask",
        "record bad-todos parentRef missing does not match an earlier item",
      ]),
    );
  });

  test("validates calendar exdates, repeatUntil, and collaborative additions", () => {
    const problems = validateWorld(
      minimalWorld({
        folders: [
          {
            name: "CalFolder",
            grants: [{ group: "Family", access: "read" }],
            notes: [],
            calendars: [
              {
                id: "cal-test",
                name: "Test Cal",
                color: "blue",
                timeZone: "America/Los_Angeles",
                events: [
                  {
                    title: "Non-repeating with exdates",
                    start: { kind: "offsetDays", days: 1 },
                    exdates: [{ kind: "offsetDays", days: 2 }],
                    repeatUntil: { kind: "offsetDays", days: 10 },
                  },
                ],
                additions: [
                  {
                    author: "rosa-reyes",
                    events: [],
                  },
                ],
              },
            ],
          },
        ],
      }),
    );
    expect(problems).toEqual(
      expect.arrayContaining([
        "calendar cal-test event 0 sets exdates without repeat",
        "calendar cal-test event 0 sets repeatUntil without repeat",
        "folder CalFolder calendar cal-test: rosa-reyes cannot write in folder CalFolder",
        "folder CalFolder calendar cal-test addition by rosa-reyes adds no events",
      ]),
    );
  });

  test("validates trash, note attachments, organizationName, and externalShares", () => {
    const base = minimalWorld({
      organizationName: " ",
      favoriteWallet: ["drivers_license", "drivers_license"],
      folders: [
        {
          name: "Owned",
          grants: [],
          notes: [],
          jsonFiles: ["harborlight-design-tokens"],
        },
      ],
      trash: {
        notes: [
          {
            id: "broken-trash-note",
            text: ({ record }) => {
              const { foo } = record("missing-record");
              return foo ?? "";
            },
          },
        ],
        passcodes: [],
      },
      externalShares: [
        {
          owner: "maya-reyes",
          organizationName: "Bad Org",
          folders: [
            {
              name: "a/b",
              icon: "plain-icon",
              access: "write",
              notes: [],
              jsonFiles: ["missing-json", "harborlight-design-tokens"],
              calendars: [
                {
                  id: "share-cal-add",
                  name: "Shared Cal",
                  color: "blue",
                  timeZone: "America/Los_Angeles",
                  events: [
                    {
                      title: "Launch",
                      start: { kind: "offsetDays", days: 1 },
                    },
                  ],
                  additions: [
                    {
                      author: "priya-natarajan",
                      events: [
                        {
                          title: "Extra",
                          start: { kind: "offsetDays", days: 2 },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          owner: "maya-reyes",
          organizationName: "Bad Org",
          folders: [],
        },
      ],
    });
    const problems = validateWorld({
      ...base,
      device: {
        ...base.device,
        notes: [
          {
            id: "note-bad-att",
            text: "Title\nBody",
            attachments: [
              { kind: "photo", id: "missing-photo" },
              { kind: "photo", id: "family-dinner" },
              { kind: "photo", id: "family-dinner" },
            ],
          },
        ],
      },
    });
    expect(problems).toEqual(
      expect.arrayContaining([
        "the tearleads organizationName cannot be blank",
        "favoriteWallet lists drivers_license more than once",
        "note note-bad-att: unknown photo attachment missing-photo",
        "note note-bad-att: duplicate attachment photo:family-dinner",
        "note broken-trash-note: Unknown record: missing-record",
        "trash.passcodes is empty; leave it out",
        "externalShare owner maya-reyes is listed more than once",
        "externalShare organizationName Bad Org is used more than once",
        "externalShare Bad Org owner maya-reyes must belong to a tearleads group",
        'externalShare Bad Org folder name "a/b" is not a plain name',
        'externalShare Bad Org folder a/b icon plain-icon must start with "theme:"',
        "externalShare Bad Org folder a/b references unknown json file missing-json",
        "externalShare Bad Org folder a/b json file harborlight-design-tokens is also placed in an owner folder",
        "externalShare Bad Org folder a/b calendar share-cal-add cannot declare additions",
        "externalShare Bad Org needs at least one shared folder",
      ]),
    );

    const sameOrgProblems = validateWorld(
      minimalWorld({
        organizationName: "Reyes-Okafor Household",
        externalShares: [
          {
            owner: "priya-natarajan",
            organizationName: "Reyes-Okafor Household",
            folders: [
              {
                name: "Shared",
                access: "read",
                notes: [{ id: "same-org-note", text: "Hi\nThere" }],
              },
            ],
          },
        ],
      }),
    );
    expect(sameOrgProblems).toContain(
      "externalShare Reyes-Okafor Household matches the owner's own organizationName",
    );
  });
});

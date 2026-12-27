import { describe, expect, test } from "bun:test";
import { world } from "../../../canon/world";
import type { Passcode, SharedFolder, World } from "../types";
import { validateWorld } from "../validate";

function withPasscodes(passcodes: readonly Passcode[]): World {
  return { ...world, device: { ...world.device, passcodes } };
}

function withFolders(
  folders: readonly SharedFolder[],
  keepSubfolders = false,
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
        folders: folders.map((folder) => ({
          ...folder,
          passcodes: folder.passcodes ?? [],
          pdfs: [],
          records: (folder.records ?? []).map(
            ({ attachments: _a, ...item }) => item,
          ),
          ...(keepSubfolders ? {} : { folders: [] }),
        })),
      },
    },
  };
}

const [family] = world.device.tearleads.folders;
if (!family) throw new Error("The canon has no shared folder.");

describe("passcodes", () => {
  const safe: Passcode = { id: "safe", title: "Safe", password: "1234" };

  test("require a title, a password, and no blank optional fields", () => {
    expect(
      validateWorld(
        withPasscodes([{ ...safe, title: " ", password: "", username: "" }]),
      ),
    ).toEqual([
      "passcode safe has no title",
      "passcode safe has no password",
      "passcode safe has a blank username",
    ]);
  });

  test("require unique IDs and titles", () => {
    expect(validateWorld(withPasscodes([safe, safe]))).toEqual([
      'passcode ID "safe" is used more than once',
      "the passcode title Safe is used more than once",
    ]);
  });

  test("reject blank URLs and notes", () => {
    expect(
      validateWorld(withPasscodes([{ ...safe, url: " ", notes: "\n" }])),
    ).toEqual([
      "passcode safe has a blank url",
      "passcode safe has a blank notes",
      "passcode safe URL   must be https on a reserved example domain",
    ]);
  });

  test("keep URLs on https and reserved example domains", () => {
    for (const url of [
      "https://account.kestrelwatch.example",
      "https://router.test",
      "https://portal.example.com",
    ]) {
      expect(validateWorld(withPasscodes([{ ...safe, url }]))).toEqual([]);
    }
    for (const url of [
      "http://account.kestrelwatch.example",
      "javascript:alert(1)",
      "https://kestrelwatch.com",
    ]) {
      expect(validateWorld(withPasscodes([{ ...safe, url }]))).toEqual([
        `passcode safe URL ${url} must be https on a reserved example domain`,
      ]);
    }
  });

  test("leave out an empty tag list", () => {
    expect(validateWorld(withPasscodes([{ ...safe, tags: [] }]))).toEqual([
      "passcode safe lists no tags; leave tags out instead",
    ]);
  });

  test("require fictional URLs, plain tags, and distinct attributes", () => {
    expect(
      validateWorld(
        withPasscodes([
          {
            ...safe,
            url: "kestrelwatch",
            tags: ["home, work"],
            attributes: [
              { name: "Code", value: "1" },
              { name: "Code", value: "2" },
              { name: "Hint", value: " " },
            ],
          },
        ]),
      ),
    ).toEqual([
      "passcode safe URL kestrelwatch must be https on a reserved example domain",
      'passcode safe tag "home, work" must be a non-empty word',
      "passcode safe has an attribute without a name or value",
      "passcode safe lists the attribute Code more than once",
    ]);
  });

  test("validate otp URIs and future calendar expirationDate", () => {
    expect(
      validateWorld(
        withPasscodes([
          {
            ...safe,
            id: "bad-otp",
            title: "Bad OTP",
            otp: "https://example.com",
          },
          {
            ...safe,
            id: "bad-exp-fmt",
            title: "Bad Exp Format",
            expirationDate: "next year",
          },
          {
            ...safe,
            id: "expired",
            title: "Expired",
            expirationDate: world.asOf,
          },
        ]),
      ),
    ).toEqual([
      "passcode bad-otp otp must be a valid otpauth://totp/ URI",
      "passcode bad-exp-fmt expirationDate next year is not a calendar date",
      `passcode expired expirationDate ${world.asOf} is not after story date`,
    ]);
  });
});

describe("shared folders", () => {
  test("grant only device groups, once each", () => {
    expect(
      validateWorld(
        withFolders([
          {
            ...family,
            grants: [
              { group: "Family", access: "write" },
              { group: "Family", access: "read" },
              { group: "Board", access: "read" },
            ],
          },
        ]),
      ),
    ).toEqual([
      "folder Family grants Board, which is not a group",
      "folder Family grants Family more than once",
    ]);
  });

  test("grant only read or write access", () => {
    const admin = {
      group: "Family",
      access: "admin",
    } as unknown as SharedFolder["grants"][number];
    expect(
      validateWorld(withFolders([{ ...family, grants: [admin] }])),
    ).toEqual(
      expect.arrayContaining(["folder Family grants unknown access admin"]),
    );
  });

  test("reject an empty addition", () => {
    const [note] = family.notes;
    if (!note) throw new Error("The Family folder has no note.");
    expect(
      validateWorld(
        withFolders([
          {
            ...family,
            notes: [
              {
                ...note,
                additions: [{ author: "rosa-reyes", text: "  " }],
              },
            ],
          },
        ]),
      ),
    ).toEqual(["note thanksgiving has an empty addition"]);
  });

  test("let only members of a writing group add to a note", () => {
    const readOnly = withFolders([
      {
        ...family,
        grants: [{ group: "Family", access: "read" }],
        records: [],
        calendars: [],
      },
    ]);
    expect(validateWorld(readOnly)).toEqual([
      "note thanksgiving: rosa-reyes cannot write in Family",
      "note thanksgiving: carlos-reyes cannot write in Family",
      "note thanksgiving: daniel-okafor cannot write in Family",
      "note thanksgiving: theo-reyes cannot write in Family",
    ]);
    const [note] = family.notes;
    if (!note) throw new Error("The Family folder has no note.");
    const outsider = withFolders([
      {
        ...family,
        notes: [
          {
            ...note,
            additions: [{ author: "priya-natarajan", text: "- Priya: pie" }],
          },
        ],
      },
    ]);
    expect(validateWorld(outsider)).toEqual([
      "note thanksgiving: priya-natarajan cannot write in Family",
    ]);
  });

  test("require plain, distinct names and note IDs unique across notes", () => {
    const [note] = family.notes;
    if (!note) throw new Error("The Family folder has no note.");
    expect(
      validateWorld(
        withFolders([
          family,
          {
            ...family,
            name: "Family",
            notes: [],
            calendars: [],
            records: [],
            passcodes: [],
          },
          {
            name: "a/b",
            grants: [],
            notes: [{ ...note, id: "gift-ideas", additions: [] }],
          },
        ]),
      ),
    ).toEqual([
      'note ID "gift-ideas" is used more than once',
      'folder name "a/b" is not a plain name',
      "the folder Family is listed more than once",
    ]);
  });

  test("reject folder passcodes that collide with root or other folders", () => {
    const [rootPasscode] = world.device.passcodes;
    if (!rootPasscode) throw new Error("Expected root passcode");
    expect(
      validateWorld(
        withFolders([
          {
            name: "Shared Codes",
            grants: [],
            notes: [],
            passcodes: [rootPasscode],
          },
        ]),
      ),
    ).toEqual([
      `passcode ID "${rootPasscode.id}" is used more than once`,
      `the passcode title ${rootPasscode.title} is used more than once`,
    ]);
  });

  test("validate folder photos and shared calendars", () => {
    expect(
      validateWorld(
        withFolders([
          {
            name: "Album A",
            grants: [],
            notes: [],
            photos: ["family-dinner", "family-dinner", "missing-photo"],
          },
          {
            name: "Album B",
            grants: [],
            notes: [],
            photos: ["family-dinner"],
            calendars: [
              {
                id: "bad-cal",
                name: " ",
                color: "magenta" as "blue",
                timeZone: "Not/A_Zone",
                events: [
                  {
                    title: "",
                    start: { kind: "monthDay", day: 31 },
                    allDay: false,
                    startTime: "18:00",
                    endTime: "17:00",
                    repeatInterval: 2,
                  },
                ],
              },
            ],
          },
        ]),
      ),
    ).toEqual([
      "photo family-dinner is placed in more than one folder",
      "folder Album A references unknown household photo missing-photo",
      "folder Album A lists photo family-dinner more than once",
      "folder Album B calendar bad-cal has no name",
      "folder Album B calendar bad-cal has an unknown color magenta",
      "folder Album B calendar bad-cal has an invalid timeZone Not/A_Zone",
      "calendar bad-cal event 0 has no title",
      "calendar bad-cal event 0 monthDay must be an integer between 1 and 28",
      "calendar bad-cal event 0 endTime precedes startTime",
      "calendar bad-cal event 0 sets repeatInterval without repeat",
    ]);
  });

  test("inherit write grants across nested folders and check sibling names", () => {
    const [note] = family.notes;
    if (!note) throw new Error("The Family folder has no note.");
    expect(
      validateWorld(
        withFolders(
          [
            {
              name: "Parent",
              grants: [{ group: "Family", access: "write" }],
              notes: [],
              folders: [
                {
                  name: "Child",
                  grants: [],
                  notes: [
                    {
                      ...note,
                      id: "nested-ok",
                      additions: [{ author: "rosa-reyes", text: "Inherited" }],
                    },
                  ],
                },
                { name: "Child", grants: [], notes: [] },
              ],
            },
          ],
          true,
        ),
      ),
    ).toEqual(["the folder Child is listed more than once"]);
  });

  test("validate direct user grants and let directly granted writers author additions", () => {
    expect(
      validateWorld(
        withFolders(
          [
            {
              name: "Direct Write",
              grants: [
                { group: "Family", access: "read" },
                { user: "sam-whitfield", access: "write" },
              ],
              notes: [
                {
                  id: "direct-write-note",
                  text: "Plan\n- Maya: start",
                  additions: [{ author: "sam-whitfield", text: "- Sam: join" }],
                },
              ],
              folders: [
                {
                  name: "Subfolder",
                  grants: [],
                  notes: [
                    {
                      id: "direct-write-nested-note",
                      text: "Nested\n- Maya: start",
                      additions: [
                        { author: "sam-whitfield", text: "- Sam: inherited" },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              name: "Direct Read",
              grants: [{ user: "marcus-bell", access: "read" }],
              notes: [],
            },
          ],
          true,
        ),
      ),
    ).toEqual([]);

    const malformed = {
      group: "Family",
      user: "sam-whitfield",
      access: "read",
    } as unknown as SharedFolder["grants"][number];
    expect(
      validateWorld(
        withFolders([
          {
            name: "Bad Users",
            grants: [
              { user: "sam-whitfield", access: "read" },
              { user: "sam-whitfield", access: "write" },
              { user: "marcus-bell", access: "read" },
              { user: "maya-reyes", access: "read" },
              { user: "unknown-person", access: "read" },
              malformed,
            ],
            notes: [
              {
                id: "read-only-user-addition",
                text: "Read only",
                additions: [{ author: "marcus-bell", text: "Denied" }],
              },
            ],
          },
        ]),
      ),
    ).toEqual([
      "folder Bad Users cannot grant access to the owner maya-reyes",
      "folder Bad Users grants unknown-person, which is not a contact",
      "folder Bad Users grant must specify exactly one of group or user",
      "folder Bad Users grants user sam-whitfield more than once",
      "note read-only-user-addition: marcus-bell cannot write in Bad Users",
    ]);
  });

  test("validate tearleads.admins and grant grantedBy delegation", () => {
    const base = withFolders([]);
    const delegatedFolders: readonly SharedFolder[] = [
      {
        name: "Delegated",
        grants: [
          {
            group: "Neighbors",
            access: "read",
            grantedBy: "daniel-okafor",
          },
          {
            user: "sam-whitfield",
            access: "write",
            grantedBy: "rosa-reyes",
          },
        ],
        notes: [],
      },
    ];
    expect(
      validateWorld({
        ...base,
        device: {
          ...base.device,
          tearleads: {
            ...base.device.tearleads,
            admins: ["daniel-okafor", "daniel-okafor", "maya-reyes", "ghost"],
            folders: delegatedFolders,
          },
        },
      }),
    ).toEqual([
      "the tearleads admin maya-reyes is already the organization owner",
      "the tearleads admin ghost is not an address book contact",
      "the tearleads admins list daniel-okafor more than once",
      "folder Delegated grantedBy rosa-reyes is not in tearleads.admins",
    ]);

    expect(
      validateWorld({
        ...base,
        device: {
          ...base.device,
          addressBook: base.device.addressBook.map((entry) =>
            entry.character === "marcus-bell"
              ? { character: entry.character }
              : entry,
          ),
          tearleads: {
            ...base.device.tearleads,
            admins: ["marcus-bell"],
            folders: [
              {
                name: "Unprovisioned",
                grants: [{ user: "marcus-bell", access: "read" }],
                notes: [],
              },
            ],
          },
        },
      }),
    ).toEqual([
      "the tearleads admin marcus-bell must belong to a tearleads group",
      "folder Unprovisioned grants marcus-bell, who must belong to a tearleads group",
    ]);

    expect(
      validateWorld({
        ...base,
        device: {
          ...base.device,
          tearleads: {
            ...base.device.tearleads,
            admins: [],
            folders: [],
          },
        },
      }),
    ).toEqual(["the tearleads admins list is empty; leave it out"]);
  });
});

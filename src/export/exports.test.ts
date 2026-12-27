import { describe, expect, test } from "bun:test";
import { world } from "../../canon/world";
import { loadHouseholdPhotos } from "../genesis/household";
import { buildDeviceFiles } from "../genesis/media";
import { renderAllPdfs } from "../genesis/pdfs";
import { googleContactsCsv } from "./googleContactsCsv";
import { buildSeedExpectations, buildTearleadsSeed } from "./tearleadsSeed";
import { addressBookVcard } from "./vcard";

const recordTitles: Readonly<Record<string, string>> = {
  insurance_policy: "Cedar Hollow Mutual Home Insurance",
  blood_pressure: "Dad's Blood Pressure",
  todo_list: "Porch railing",
  license: "Cascadia License",
};
const rosterNames: Readonly<Record<string, string>> = {
  "rosa-reyes": "Rosa Reyes",
  "carlos-reyes": "Carlos Reyes",
  "daniel-okafor": "Daniel Okafor",
  "theo-reyes": "Theo Reyes",
};

describe("buildTearleadsSeed", () => {
  const photos = loadHouseholdPhotos(world);
  const pdfs = renderAllPdfs(world);
  const deviceFiles = buildDeviceFiles(world);
  const seed = buildTearleadsSeed(world, photos, pdfs, deviceFiles);

  test("seeds the owner's address book, notes, and all 25 document kinds", () => {
    expect(seed.contacts).toHaveLength(world.device.addressBook.length);
    expect(seed.contacts[0]?.fields).toEqual({
      birthday: "1963-07-22",
      firstName: "Rosa",
      lastName: "Reyes",
      nickname: "Mom",
    });
    expect(seed.contacts[0]?.rows).toEqual([
      {
        recordType: "postalAddress",
        label: "Home",
        street: "88 Juniper Lane",
        locality: "Cedar Hollow",
        region: "CS",
        postalCode: "98432",
        countryCode: "USA",
      },
    ]);
    expect(seed.contacts[1]?.fields).toEqual({
      birthday: "1961-10-18",
      firstName: "Carlos",
      lastName: "Reyes",
      nickname: "Dad",
    });
    expect(seed.notes).toHaveLength(world.device.notes.length);
    expect(seed.files.map((file) => file.kind)).toEqual([
      "drivers_license",
      "passport",
      "birth_certificate",
      "credit_card",
      "tool",
      "tool",
      "appliance",
      "appliance",
      "vehicle",
      "weight",
      "blood_pressure",
      "insurance_policy",
      "insurance_policy",
      "insurance_policy",
      "insurance_policy",
      "license",
      "eyeglass_prescription",
      "medication",
      "todo_list",
      ...world.device.passcodes.map(() => "passcode"),
      "pdf",
      "pdf",
      "audio",
      "audio",
      "generic_file",
    ]);
    // Working contacts include both Home and Work postal addresses.
    expect(seed.contacts[1]?.rows).toEqual([
      {
        recordType: "postalAddress",
        label: "Home",
        street: "88 Juniper Lane",
        locality: "Cedar Hollow",
        region: "CS",
        postalCode: "98432",
        countryCode: "USA",
      },
      {
        recordType: "postalAddress",
        label: "Work",
        street: "14 Drydock Lane",
        locality: "Port Alder",
        region: "CS",
        postalCode: "98470",
        countryCode: "USA",
      },
    ]);
  });

  test("marks each equipment and vehicle item's first photo as its avatar", () => {
    for (const file of seed.files.filter(
      (item) =>
        item.kind === "tool" ||
        item.kind === "appliance" ||
        item.kind === "vehicle",
    )) {
      const slotId =
        file.kind === "vehicle" ? "vehicle-photos" : "equipment-photos";
      const gallery = file.attachments.filter((item) => item.slot === slotId);
      expect(gallery[0]?.avatar).toBe(true);
      expect(
        file.attachments.filter((item) => item.avatar === true),
      ).toHaveLength(1);
    }
    expect(
      seed.files
        .filter(
          (file) =>
            file.kind !== "tool" &&
            file.kind !== "appliance" &&
            file.kind !== "vehicle",
        )
        .flatMap((file) => file.attachments)
        .some((item) => item.avatar),
    ).toBe(false);
  });

  test("writes passcodes with tags joined and protected attributes", () => {
    const passcode = (name: string) =>
      seed.files.find(
        ({ kind, fields: { title } }) => kind === "passcode" && title === name,
      );
    const alarm = passcode("Alarm system");
    expect(alarm).toEqual({
      id: "alarm-system",
      kind: "passcode",
      fields: {
        title: "Alarm system",
        username: "maya.reyes",
        password: "2580",
        url: "https://account.kestrelwatch.example",
        notes: "Kestrel Watch panel by the front door.",
        tags: "home",
      },
      attachments: [],
      rows: [
        { name: "Monitoring account", value: "KW-20817" },
        { name: "Duress code", value: "2581", protected: "true" },
      ],
    });
    const garage = passcode("Garage door");
    expect(garage?.rows).toBeUndefined();
    expect(Object.keys(garage?.fields ?? {})).not.toContain("username");
  });

  test("shares group folders and individual-user folders alongside private Work", () => {
    expect(seed.folders).toHaveLength(8);
    const [
      family,
      album,
      work,
      pepper,
      emergency,
      harborlight,
      porchWorkshop,
      gravelRoutes,
    ] = seed.folders;
    expect(family?.name).toBe("Family");
    expect(family?.grants).toEqual([{ group: "Family", access: "write" }]);
    const [note] = family?.notes ?? [];
    expect(note?.text.split("\n")[0]).toBe("Thanksgiving at Mom's");
    expect(note?.additions.map(({ author }) => author)).toEqual([
      "rosa-reyes",
      "carlos-reyes",
      "daniel-okafor",
      "theo-reyes",
    ]);
    // The records several members add to, plus shared Wi-Fi passcode and mortgage PDF.
    expect(
      family?.files?.map(({ kind, additions }) => [
        kind,
        additions?.map(({ author }) => author),
      ]),
    ).toEqual([
      ["insurance_policy", ["rosa-reyes", "carlos-reyes", "daniel-okafor"]],
      ["blood_pressure", ["carlos-reyes", "rosa-reyes", "carlos-reyes"]],
      [
        "todo_list",
        ["carlos-reyes", "rosa-reyes", "daniel-okafor", "theo-reyes"],
      ],
      ["license", ["daniel-okafor"]],
      ["passcode", undefined],
      ["pdf", undefined],
    ]);
    expect(family?.calendars).toHaveLength(1);
    expect(family?.calendars?.[0]?.name).toBe("Family");
    expect(family?.calendars?.[0]?.events.length).toBeGreaterThanOrEqual(10);
    expect(family?.folders?.map(({ name }) => name)).toEqual([
      "Health",
      "Trips",
    ]);
    expect(family?.folders?.[1]?.folders?.map(({ name }) => name)).toEqual([
      "Lake Kestrel",
    ]);
    expect(family?.folders?.[1]?.folders?.[0]?.grants).toEqual([
      { group: "Friends", access: "read" },
    ]);
    expect(album?.name).toBe("Family Photos");
    expect(album?.grants).toEqual([{ group: "Family", access: "write" }]);
    expect(album?.files?.map(({ fields: { fileName } }) => fileName)).toEqual([
      "Sunday dinner at Mom's.jpg",
      "Waterfront walk with Pepper.jpg",
      "Porch afternoon at Mom and Dad's.jpg",
    ]);
    expect(album?.folders?.map(({ name }) => name)).toEqual(["Videos"]);
    expect(work?.name).toBe("Work");
    expect(work?.grants).toEqual([]);
    expect(work?.calendars?.[0]?.name).toBe("Work");
    expect(work?.folders?.map(({ name }) => name)).toEqual([
      "Harborlight Studio",
    ]);
    expect(pepper?.name).toBe("Pepper");
    expect(pepper?.grants).toEqual([
      { group: "Family", access: "write" },
      { group: "Neighbors", access: "read", grantedBy: "daniel-okafor" },
    ]);
    expect(emergency?.name).toBe("Emergency Binder");
    expect(emergency?.grants).toEqual([{ group: "Family", access: "read" }]);
    expect(harborlight?.name).toBe("Harborlight Shared");
    expect(harborlight?.grants).toEqual([{ group: "Work", access: "write" }]);
    expect(porchWorkshop?.name).toBe("Porch Workshop");
    expect(porchWorkshop?.icon).toBe("theme:wrench");
    expect(porchWorkshop?.grants).toEqual([
      { group: "Family", access: "read" },
      {
        user: "sam-whitfield",
        access: "write",
        grantedBy: "daniel-okafor",
      },
    ]);
    expect(porchWorkshop?.linkedDocuments).toEqual(["drill", "circular-saw"]);
    expect(
      porchWorkshop?.notes[0]?.additions.map(({ author }) => author),
    ).toEqual(["sam-whitfield"]);
    expect(porchWorkshop?.files?.[0]?.additions?.[0]?.author).toBe(
      "sam-whitfield",
    );
    expect(gravelRoutes?.name).toBe("Gravel Routes");
    expect(gravelRoutes?.icon).toBe("theme:push-pin");
    expect(gravelRoutes?.grants).toEqual([
      { user: "marcus-bell", access: "read" },
    ]);
    expect(gravelRoutes?.linkedDocuments).toEqual([
      "lake-kestrel-loop",
      "bike-maintenance",
    ]);
  });

  test("uses the slots and field names tearleads defines", () => {
    const [license, passport, birthCertificate] = seed.files;
    expect(license?.fields).toEqual({
      expirationDate: "2032-03-14",
      licenseId: "R620-4183-9147",
    });
    expect(license?.attachments.map((item) => item.slot)).toEqual([
      "front",
      "back",
    ]);
    expect(passport?.fields).toEqual({
      expirationDate: "2033-06-01",
      fullName: "Maya Elena Reyes",
      issuingCountry: "Utopia",
      passportNumber: "UA4821937",
    });
    expect(passport?.attachments[0]?.slot).toBe("passport-image");
    expect(birthCertificate?.fields).toEqual({
      certificateNumber: "UT-B-1991-0314-042",
      dateOfBirth: "1991-03-14",
      fullName: "Maya Elena Reyes",
      issueDate: "1991-03-20",
      issuingAuthority: "Aurelia Civil Registry, Utopia",
      parentNames: "Rosa María Reyes; Carlos Eduardo Reyes",
      placeOfBirth: "Aurelia, Utopia",
    });
    expect(birthCertificate?.attachments[0]?.slot).toBe(
      "birth-certificate-image",
    );
  });

  test("groups everyone saved with a group label under a stable ID", () => {
    expect(seed.groups).toEqual([
      {
        name: "Family",
        members: ["rosa-reyes", "carlos-reyes", "daniel-okafor", "theo-reyes"],
      },
      { name: "Work", members: ["priya-natarajan"] },
      { name: "Friends", members: ["sam-whitfield", "marcus-bell"] },
      { name: "Neighbors", members: ["hana-kobayashi"] },
    ]);
    const ids = seed.contacts.map((contact) => contact.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("priya-natarajan");
  });

  test("refuses a group nobody belongs to or a member who is not a contact", () => {
    const lonely = {
      ...world,
      device: {
        ...world.device,
        tearleads: { ...world.device.tearleads, groups: ["Nope"] },
      },
    };
    expect(() => buildTearleadsSeed(lonely, photos, pdfs, deviceFiles)).toThrow(
      "No address-book entry has the group label Nope.",
    );
    expect(() =>
      buildSeedExpectations({
        ...seed,
        groups: [{ name: "Family", members: ["maya-reyes"] }],
      }),
    ).toThrow("Group member maya-reyes is not a contact.");
  });

  test("resolves computed notes from canon", () => {
    const gifts = seed.notes.find((note) => note.text.startsWith("Gift ideas"));
    expect(gifts?.text).toContain("Theo (June 2)");
    expect(gifts?.text).toContain("Mom (July 22)");
    expect(gifts?.text).toContain("Dad (October 18)");
    const dinner = seed.notes.find((note) =>
      note.text.startsWith("Sunday dinner at Mom's"),
    );
    expect(dinner?.text).toContain("Juniper Pharmacy");
  });

  test("includes schema v10 org profile, owner, contact galleries, icons, primary hub, note attachments, trash, external shares, and user grants", () => {
    expect(seed.schemaVersion).toBe(10);
    expect(seed.admins).toEqual(["daniel-okafor"]);
    expect(seed.organizationName).toBe("Reyes-Okafor Household");
    expect(seed.owner?.id).toBe("maya-reyes");
    expect(seed.owner?.avatar?.file).toBe("avatar-maya-reyes.png");
    expect(seed.owner?.photos?.map(({ file }) => file)).toEqual([
      "household-family-dinner.jpg",
      "household-family-walk.jpg",
      "household-family-porch.jpg",
    ]);
    const daniel = seed.contacts.find((c) => c.id === "daniel-okafor");
    expect(daniel?.photos).toHaveLength(3);
    const designNote = seed.notes.find((n) => n.id === "design-review");
    expect(designNote?.favorite).toBe(true);
    expect(designNote?.attachments).toEqual([
      { file: "harborlight-brand-mark.svg", mimeType: "image/svg+xml" },
    ]);
    const family = seed.folders[0];
    expect(family?.icon).toBe("theme:users-three");
    expect(family?.favorite).toBe(true);
    expect(family?.notes[0]?.attachments).toEqual([
      { file: "household-family-porch.jpg", mimeType: "image/jpeg" },
    ]);
    const momHub = family?.folders?.[0]?.folders?.[0];
    expect(momHub?.name).toBe("Mom");
    expect(momHub?.icon).toBe("theme:user");
    expect(momHub?.linkedDocuments).toEqual(["rosa-reyes", "rosa-lisinopril"]);
    expect(momHub?.primaryDocument).toBe("rosa-reyes");
    const emergency = seed.folders.find((f) => f.name === "Emergency Binder");
    expect(emergency?.icon).toBe("theme:shield-check");
    expect(emergency?.linkedDocuments).toEqual([
      "cascadia-sound-health-insurance",
    ]);
    expect(emergency?.files?.map(({ kind }) => kind)).toEqual([
      "passcode",
      "passport",
      "passport",
      "drivers_license",
    ]);
    expect(seed.trash?.notes).toHaveLength(1);
    expect(seed.trash?.files).toHaveLength(1);
    expect(seed.externalShares?.map((s) => s.organizationName)).toEqual([
      "Harborlight Studio",
      "88 Juniper Lane",
    ]);
  });

  test("derives the strings the screenshot run asserts on", () => {
    const {
      schemaVersion,
      organizationName,
      owner,
      photos,
      tools,
      appliances,
      vehicles,
      weight,
      bloodPressure,
      groups,
      admins,
      passcodes,
      pdfs: pdfItems,
      folders,
      driversLicenses,
      passports,
      insurancePolicies,
      licenses,
      eyeglassPrescriptions,
      medications,
      todoLists,
      envFiles,
      jsonFiles,
      audio,
      videos,
      genericFiles,
      favorites,
      trash,
      externalShares,
      ...walletExpectations
    } = buildSeedExpectations(seed);
    expect(schemaVersion).toBe(10);
    expect(organizationName).toBe("Reyes-Okafor Household");
    expect(owner).toEqual({ displayName: "Maya Reyes", photoCount: 4 });
    expect(driversLicenses).toHaveLength(2);
    expect(passports).toHaveLength(3);
    expect(favorites).toEqual({
      folders: ["Family", "Pepper"],
      documents: [
        "Design review: onboarding refresh",
        "Driver's License R620-4183-9147",
        "2021 Vespera Ridgeway",
        "Cascadia Sound Health Insurance",
        "Thanksgiving at Mom's",
        "Porch railing",
      ],
    });
    expect(trash).toEqual({
      notes: ["Old 2025 cabin packing draft"],
      files: [{ kind: "passcode", title: "Old apartment Wi-Fi (2024)" }],
    });
    expect(externalShares).toEqual([
      {
        owner: "Priya Natarajan",
        organizationName: "Harborlight Studio",
        folders: [
          {
            name: "Design System",
            icon: "theme:layout",
            access: "write",
            noteTitles: ["Harborlight token naming conventions"],
            fileTitles: ["component-matrix.json"],
            calendarNames: ["Harborlight Releases"],
          },
          {
            name: "Studio Handbook",
            icon: "theme:book-open-user",
            access: "read",
            noteTitles: ["Harborlight Studio Handbook"],
            fileTitles: [],
            calendarNames: [],
          },
        ],
      },
      {
        owner: "Rosa Reyes",
        organizationName: "88 Juniper Lane",
        folders: [
          {
            name: "Family Estate",
            icon: "theme:shield-check",
            access: "read",
            noteTitles: [
              "88 Juniper Lane house records",
              "Aurelia family contacts",
            ],
            fileTitles: [],
            calendarNames: [],
          },
        ],
      },
    ]);
    expect(groups).toEqual([
      {
        name: "Family",
        members: ["Rosa Reyes", "Carlos Reyes", "Daniel Okafor", "Theo Reyes"],
      },
      { name: "Work", members: ["Priya Natarajan"] },
      { name: "Friends", members: ["Sam Whitfield", "Marcus Bell"] },
      { name: "Neighbors", members: ["Hana Kobayashi"] },
    ]);
    expect(admins).toEqual(["Daniel Okafor"]);
    expect(passcodes.map(({ title }) => title)).toEqual([
      ...world.device.passcodes.map(({ title }) => title),
      "88 Juniper Lane Wi-Fi",
      "Alder Crest spare key lockbox",
      "Fireproof binder lockbox",
    ]);
    expect(
      passcodes.find(({ title }) => title === "88 Juniper Lane Wi-Fi")
        ?.folderPath,
    ).toEqual(["Family"]);
    expect(
      passcodes.find(({ title }) => title === "Alarm system")?.folderPath,
    ).toBeUndefined();
    expect(
      passcodes.find(({ title }) => title === "Alarm system")?.attributeCount,
    ).toBe(2);
    const ssoFields = passcodes.find(
      ({ title }) => title === "Harborlight Studio SSO",
    )?.fields;
    const { otp } = ssoFields ?? {};
    expect(otp).toStartWith("otpauth://totp/");
    expect(folders).toHaveLength(8);
    expect(folders[0]?.name).toBe("Family");
    expect(folders[0]?.grants).toEqual([{ group: "Family", access: "write" }]);
    expect(folders[0]?.notes).toEqual([
      {
        title: "Thanksgiving at Mom's",
        text: [
          "Thanksgiving at Mom's",
          "Thursday, November 26. Dinner at 4.",
          "- Maya: flan and the folding chairs",
          "- Rosa: turkey is ordered from Juniper Market; I'll pick it up Wednesday",
          "- Carlos: firewood for the patio and I'll carve the turkey",
          "- Daniel: cider, and I'll set up the long table",
          "- Theo: pumpkin empanadas and the playlist",
        ].join("\n"),
        authors: ["Rosa Reyes", "Carlos Reyes", "Daniel Okafor", "Theo Reyes"],
        attachmentCount: 1,
        favorite: true,
      },
    ]);
    expect(folders[0]?.files).toEqual(
      (seed.folders[0]?.files ?? []).map((file) => {
        const { fileName, title = "" } = file.fields;
        return file.additions
          ? {
              kind: file.kind,
              title: recordTitles[file.kind] ?? "",
              imageCount: file.attachments.length,
              fields: file.fields,
              ...(file.rows ? { rows: file.rows } : {}),
              additions: file.additions.map((addition) => ({
                ...addition,
                author: rosterNames[addition.author] ?? "",
              })),
            }
          : {
              kind: file.kind,
              title: fileName ?? title,
              imageCount: file.attachments.length,
            };
      }),
    );
    expect(folders[0]?.folders?.map(({ name }) => name)).toEqual([
      "Health",
      "Trips",
    ]);
    expect(folders[1]?.name).toBe("Family Photos");
    expect(folders[1]?.folders?.[0]?.name).toBe("Videos");
    expect(folders[2]?.name).toBe("Work");
    expect(folders[2]?.folders?.[0]?.name).toBe("Harborlight Studio");
    expect(folders[3]?.name).toBe("Pepper");
    expect(folders[3]?.grants).toEqual([
      { group: "Family", access: "write" },
      { group: "Neighbors", access: "read", grantedBy: "Daniel Okafor" },
    ]);
    expect(folders[4]?.name).toBe("Emergency Binder");
    expect(folders[5]?.name).toBe("Harborlight Shared");
    expect(folders[6]?.name).toBe("Porch Workshop");
    expect(folders[6]?.grants).toEqual([
      { group: "Family", access: "read" },
      {
        user: "Sam Whitfield",
        access: "write",
        grantedBy: "Daniel Okafor",
      },
    ]);
    expect(folders[7]?.name).toBe("Gravel Routes");
    expect(folders[7]?.grants).toEqual([
      { user: "Marcus Bell", access: "read" },
    ]);
    expect(tools.map(({ avatar }) => avatar)).toEqual([
      "household-drill.jpg",
      "household-circular-saw.jpg",
    ]);
    expect(appliances.map(({ avatar }) => avatar)).toEqual([
      "household-washing-machine.jpg",
      "household-refrigerator.jpg",
    ]);
    expect(vehicles).toHaveLength(1);
    expect(vehicles[0]).toMatchObject({
      title: "2021 Vespera Ridgeway",
      imageCount: 1,
      hasRegistrationPdf: true,
      hasTitlePdf: true,
      avatar: "household-vehicle-ridgeway.jpg",
      serviceCount: 4,
    });
    expect(insurancePolicies.map(({ title }) => title)).toEqual([
      "Cascadia Sound Health Insurance",
      "Cedar Hollow Mutual Auto Insurance",
      "Cedar Hollow Mutual Renters Insurance",
      "Cascadia Sound Dental Insurance",
      "Cedar Hollow Mutual Home Insurance",
    ]);
    expect(licenses.map(({ title }) => title)).toEqual([
      "Cascadia Fishing License",
      "Cascadia License",
      "Cascadia Boating License",
    ]);
    expect(eyeglassPrescriptions).toHaveLength(2);
    expect(medications.map(({ title }) => title)).toEqual([
      "Cetirizine 10 mg",
      "Lisinopril 10 mg",
    ]);
    expect(todoLists.map(({ title }) => title)).toEqual([
      "Lake Kestrel weekend prep",
      "Porch railing",
      "Onboarding refresh",
      "Q4 onboarding launch",
      "Porch millwork & shop prep",
    ]);
    expect(envFiles.map(({ title }) => title)).toEqual([".env.local"]);
    expect(jsonFiles.map(({ title }) => title)).toEqual([
      "harborlight-design-tokens.json",
      "gravel-tire-setup.json",
    ]);
    expect(audio.map(({ title }) => title)).toEqual([
      "Harbor Bell Chime.wav",
      "Cedar Hollow Porch Chime.wav",
    ]);
    expect(videos.map(({ title }) => title)).toEqual([
      "Waterfront walk with Pepper.mp4",
    ]);
    expect(genericFiles.map(({ title }) => title)).toEqual([
      "Lake Kestrel Loop.gpx",
      "Lake Kestrel Cabin Checklist.csv",
      "Harborlight Release Notes.md",
      "harborlight-brand-mark.svg",
      "Porch Railing Cut List.csv",
      "Port Alder Coastal Loop.gpx",
    ]);
    expect(photos.some((photo) => "avatar" in photo)).toBe(false);
    expect(photos).toHaveLength(3);
    expect(pdfItems).toHaveLength(3);
    expect(pdfItems.map(({ title }) => title)).toEqual([
      "Alder Grove Bank Statement - Sep 2026.pdf",
      "Reyes-Okafor Marriage Record Filing - 2019.pdf",
      "88 Juniper Lane Mortgage Statement - Sep 2026.pdf",
    ]);
    expect(photos.every((photo) => photo.folder === "Family Photos")).toBe(
      true,
    );
    expect(tools).toHaveLength(2);
    expect(appliances).toHaveLength(2);
    expect(weight.rowCount).toBe(16);
    expect(bloodPressure.rowCount).toBe(16);
    expect(walletExpectations).toEqual({
      contact: { displayName: "Daniel Okafor" },
      driversLicense: {
        imageCount: 2,
        title: "Driver's License R620-4183-9147",
      },
      note: {
        bodyLine: "Priya wants the empty states reworked before Thursday.",
        title: "Design review: onboarding refresh",
      },
      passport: { imageCount: 1, title: "Passport UA4821937" },
      birthCertificate: {
        imageCount: 1,
        title: "Birth Certificate Maya Elena Reyes",
      },
      creditCard: { imageCount: 2, title: "Alder Grove Bank ending in 4242" },
    });
  });
});

describe("googleContactsCsv", () => {
  const [header = "", ...rows] = googleContactsCsv(world)
    .trimEnd()
    .split(/\n(?=[^\n]*,[^\n]*,)/);

  test("writes Google's 38 columns", () => {
    expect(header.split(",")).toHaveLength(38);
    expect(header.startsWith("First Name,Middle Name,Last Name,")).toBe(true);
  });

  test("quotes multi-line addresses", () => {
    expect(rows.join("\n")).toContain(
      '"88 Juniper Lane\nCedar Hollow, CS 98432\nUSA"',
    );
  });
});

describe("addressBookVcard", () => {
  const vcard = addressBookVcard(
    world,
    new Map([["rosa-reyes", new Uint8Array(200).fill(7)]]),
  );

  test("writes one card per address book entry", () => {
    expect(vcard.match(/BEGIN:VCARD/g)).toHaveLength(
      world.device.addressBook.length,
    );
    expect(vcard).toContain("NICKNAME:Mom\r\n");
  });

  test("escapes structured-value separators", () => {
    const withSemicolon = {
      ...world,
      characters: world.characters.map((character) =>
        character.id === "rosa-reyes"
          ? {
              ...character,
              address: {
                ...character.address,
                street: "88 Juniper Lane; Rear",
              },
            }
          : character,
      ),
    };
    expect(addressBookVcard(withSemicolon, new Map())).toContain(
      "ADR;TYPE=HOME:;;88 Juniper Lane\\; Rear;Cedar Hollow;CS;98432;USA\r\n",
    );
  });

  test("folds long lines at 75 octets with CRLF", () => {
    const lines = vcard.split("\r\n");
    expect(lines.every((line) => Buffer.byteLength(line, "utf8") <= 75)).toBe(
      true,
    );
    expect(lines.some((line) => line.startsWith(" "))).toBe(true);
  });

  test("emits ADR;TYPE=WORK for contacts with a work address", () => {
    expect(vcard).toContain(
      "ADR;TYPE=WORK:;;14 Drydock Lane;Port Alder;CS;98470;USA\r\n",
    );
    expect(vcard).toContain(
      "ADR;TYPE=WORK:;Suite 300;100 Harborlight Wharf;Port Alder;CS;98471;USA\r\n",
    );
  });
});

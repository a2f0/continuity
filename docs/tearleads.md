# tearleads integration

tearleads loads a seed specification into an account with its `tearleads
seed` command, and its screenshot run seeds a fixture account the same way.
Writing documents and organization groups needs tearleads' client SDK, so that
stays in tearleads; this repository supplies the specification and its
attachments.

## Contract

`genesis/tearleads/seed.json` matches `SeedSpec` in tearleads'
`packages/app-domain/src/document-types/continuity/seedTypes.ts`:

- `schemaVersion`: currently `10`; consumers must reject unsupported versions.
  Version 10 adds direct individual-user folder grants (`{ user, access }`)
  alongside group grants (`{ group, access }`) on `SeedFolder.grants`, plus
  optional organization co-admins (`admins` on `SeedSpec`) and delegated grant
  provisioning (`grantedBy` on `SeedFolderGrant`). Direct writers can author
  collaborative note/file/calendar additions on the folder and its nested
  subfolders, and co-admins join the organization's reserved `Admins` group and
  organization policy so they can provision grants under their own accounts.
  The dataset promotes Daniel Okafor (`daniel-okafor`) as co-admin of the
  `Reyes-Okafor Household` organization, having him provision both an existing
  group grant (`Pepper`: `Neighbors` read) and a new individual-user grant
  (`Porch Workshop`: Sam Whitfield write, alongside `Family` read, Sam's
  collaborative note and to-do additions, linked Alderforge tools, and a
  cut-list CSV), while Maya provisions a pure individual-user share (`Gravel
  Routes`: Marcus Bell read, with coastal GPX route, tire-setup JSON, and
  linked Lake Kestrel GPX + bike maintenance note).
  Version 9 adds multi-org showcase and rich container/document metadata:
  - `organizationName` and `owner` (Maya Reyes's self-contact profile with
    avatar and multi-photo gallery) on `SeedSpec`;
  - `photos` multi-photo galleries on `SeedContact` derived from household
    photos each character appears in;
  - `id` on notes and files, and `favorite` flags on folders, notes, and files;
  - `icon` (`theme:<icon-name>` validated against tearleads' icon pack
    vocabulary), `linkedDocuments` (multi-folder DAG links), and
    `primaryDocument` (e.g. `Family/Health/Mom` linked to `rosa-reyes` and
    `rosa-lisinopril` for `ContactContainerView`) on `SeedFolder`;
  - family identity documents (`characterDocuments`) in read-only `Emergency
    Binder` (Rosa's and Carlos's passports, Daniel's driver's license);
  - `attachments` on `SeedNote` and `SeedFolderNote`;
  - `id`/`parentRef` subtasks, `assigneeContact`, and relative `dueOffsetDays`
    cells on `todo_list` rows;
  - `exdates`, `repeatUntil`, and collaborative member `additions` on
    `SeedCalendar`;
  - `trash` soft-deleted notes and files for the organization's Trash container;
  - `externalShares` inbound peer organizations (`Harborlight Studio` owned by
    Priya Natarajan and `88 Juniper Lane` owned by Rosa Reyes).
  Version 8 covered all 25 tearleads document types and added:
  - `rows` on `contacts` (`recordType: "postalAddress"` postal address entries);
  - `text` on `files` (used for `json_file` bodies);
  - recursive nested `folders` inside `SeedFolder` (child folders inherit write
    grants from ancestor folders, e.g. `Family/Health`, `Family/Trips/Lake
    Kestrel`, `Family Photos/Videos`, and private `Work/Harborlight Studio`);
  - row-backed `env_file`, `medication`, and `vehicle` documents, plus
    `vehicle` (`vehicle-photos` avatar + `title` and `registration` PDFs),
    `insurance_policy` (cards + declarations PDFs), `license` (cards +
    certificate PDFs), `medication` (vial label + Rx PDFs),
    `eyeglass_prescription`, `audio` (`.wav`), `video` (`.mp4`), and
    `generic_file` (`.gpx`, `.csv`) documents;
  - `purchaseDate` and `warrantyExpirationDate` on `tool` and `appliance`
    documents, `otp` and `expirationDate` on `passcode` entries, and `priority`,
    `dueDate`, `repeat`, and `lastCompletedAt` cells on `todo_list` items.
  Version 7 added `additions` to folder `files`: the fields a group member
  sets and the rows they append under their own account, so a record, a
  tracker, and a to-do list each have several authors, as folder notes do. A
  version 6 consumer would write those files without their members' parts.
  Version 6 added contact `birthday` fields, folder `files` (used for the shared
  `Family Photos` album container), and folder `calendars` with relative date
  schedules (`offsetDays`, `monthDay`, `firstWeekdayOfMonth`) so tearleads
  resolves a populated `Family` calendar relative to the seed date without
  putting a clock in `genesis/`.
  Version 5 renamed `birth_certificate`'s `dateIssued` field to `issueDate` to
  match tearleads' normalized date keys. Version 4 added `folders`, passcode
  files with attribute rows, and attachment `avatar` flags, which a version 3
  consumer would refuse or drop.
- `identitySeedPhrase`: the BIP39 phrase of the fixture account tearleads'
  screenshot run seeds and signs in as. It comes from `canon/device/device.ts`.
  Version 3 dropped version 2's backup `password`.
- `contacts`: the owner's address book as `firstName`, `lastName`, `birthday`,
  and `nickname` fields, with an `avatar` attachment for the `contact-avatar`
  slot, optional `photos` gallery entries derived from household photos, and
  `"Home"` (plus `"Work"` for working contacts) `postalAddress` rows.
  Each contact's `id` is its canon character ID, stable across versions.
  `owner` supplies the same shape for Maya Reyes's self-contact.
- `notes`: the owner's notes.
- `files`: wallet documents, two Alderforge tools, two Hearthmere appliances,
  Maya's weight and blood pressure trackers, her passcodes, and her personal
  PDF documents (her Alder Grove Bank statement and Reyes–Okafor marriage
  record filing; family photos live in the `Family Photos` folder container,
  and Mom and Dad's mortgage statement lives in the shared `Family` folder).
  Tracker `rows` are first-class row fields; weights carry their own units and
  every measurement has an explicit time zone. Passcode fields are tearleads'
  `title`, `username`, `password`, `url`, `notes`, and comma-joined `tags`,
  with blank ones left out; each extra attribute is a row of `name`, `value`,
  and `protected: "true"` when it is masked.
- `groups`: organization groups, each a `name` and the contact `id`s of its
  `members`. One group exists per label in the device's `tearleads.groups`,
  holding everyone saved with that label: `Family`, `Work`, `Friends`, and
  `Neighbors`. tearleads gives each member an account, adds them to the
  owner's roster, and then to each matching group.
- `admins`: optional list of contact `id`s promoted to organization co-admins
  alongside the owner (`daniel-okafor`). tearleads adds them to the reserved
  `Admins` group and mirrors them in the organization policy.
- `folders`: folders tearleads creates under the owner's root, from
  `tearleads.folders` in `canon/device/folders.ts`. Each `grants` zero or more
  groups (`{ group, access }`) or individual roster users (`{ user, access }`)
  `read` or `write` access, optionally naming a co-admin in `grantedBy` who
  provisions that grant under their own account, and holds `notes`, optional
  `files` (records, shared passcodes, photos, PDFs, media, generic/env/JSON
  files), and optional `calendars`. A note's `text` is the owner's; each of its
  `additions` is a line a member with write access (by contact `id`, via either
  a writing group or a direct user `write` grant) appends as themselves,
  in order, so the note has several authors. Today the dataset covers private
  (`Work`), single-group write (`Family`, `Family Photos`, `Harborlight Shared`),
  read-only (`Emergency Binder`), mixed multi-group with co-admin delegation
  (`Pepper`: `Family` write + `Neighbors` read granted by `daniel-okafor`),
  nested read grants (`Family/Trips/Lake Kestrel`: inherited `Family` write +
  `Friends` read), mixed group-plus-user with co-admin delegation
  (`Porch Workshop`: `Family` read + `sam-whitfield` write granted by
  `daniel-okafor`), and pure direct user grants (`Gravel Routes`: `marcus-bell`
  read). Canon validation lets only members granted write (via group or direct
  user grant, directly or inherited) add to a folder's notes, records, or
  calendars, and restricts `grantedBy` to declared `admins`.

  A folder file may also carry `additions`, from the folder's `records` in
  canon. The owner writes the file's `fields` and `rows`; each addition then
  names a member (by contact `id`) and the `fields` they set, the `rows` they
  append, or both, applied in order. A member may add more than once. The
  `Family` folder holds four such records, covering distinct structures:

  | Kind | Members add | Shows in tearleads |
  | --- | --- | --- |
  | `insurance_policy` | Fields: the policy number, agent, and dates | Who last set each field |
  | `blood_pressure` | Rows: Carlos's and Rosa's readings | Who created and set each reading |
  | `todo_list` | Rows: each person's items, some completed | Who completed each item |
  | `license` | Fields: Daniel's teaching credential number | Shared credential with member attribution |

  To-do rows carry tearleads' `text`, an optional `completedAt` timestamp and
  `notes`, and an `order` cell: tearleads' base-62 order key, one digit per
  item, numbered through the owner's rows and then each addition's. An item's
  completion is attributed to whoever wrote its `completedAt`, so a member
  completes only items they add. Canon validation keeps each record to its
  kind's fields and cells (`src/canon/validation/records.ts`), and rejects an
  addition that changes nothing or repeats a row. The owner sets the fields
  tearleads titles a record from, and no addition changes them, so the title
  in `expectations.json` holds once every addition is in.

| Kind | Attachment slots |
| --- | --- |
| `drivers_license` | `front`, `back` (resolved by the seeder) |
| `passport` | `passport-image` |
| `birth_certificate` | `birth-certificate-image` |
| `credit_card` | `credit-card-front-image`, `credit-card-back-image` |
| `insurance_policy` | `card-front`, `card-back`, `policy-documents` |
| `license` | `front`, `back`, `license-documents` |
| `medication` | `label`, `prescription` |
| `tool`, `appliance` | `equipment-photos` (repeatable), `receipt-image` |
| `vehicle` | `vehicle-photos` (repeatable), `title`, `registration` |
| `image`, `pdf`, `audio`, `video`, `generic_file` | Unslotted attachment |
| `passcode`, `env_file`, `json_file` | None |

An attachment with `avatar: true` is the photo the document shows as its
avatar. Each tool and appliance marks its first `equipment-photos` photo; the
seeder points the document's `avatarPhotoSlotId` field at that photo's slot.

Attachment `file` values are names beside `seed.json`. Household photos use
`household-<id>.jpg` names to avoid collisions with wallet images. Birth
certificates
resolve the holder's name, birth date, birthplace, and parent names from canon
into tearleads' `certificateNumber`, `fullName`, `dateOfBirth`, `placeOfBirth`,
`parentNames`, `issuingAuthority`, and `issueDate` fields.
Credit cards resolve the cardholder name and expiration month from canon;
their non-payment numbers start with `0000` and the specimen CVV is `000`.

`genesis/tearleads/expectations.json` lists the strings the screenshot run
asserts on: a contact's display name, the first note's title and body line,
each wallet document's title and image count, each seeded PDF's title,
attachment count, page count, fields, and optional folder, each group's name
with its members' roster names (`firstName lastName`), and the top-level
`admins` roster names (`Daniel Okafor`). Optional wallet kinds are omitted
when the device does not select them. Each passcode lists its fields and
attribute count; each tool and appliance names its `avatar` file; and each
folder lists its grants (resolving `user` and `grantedBy` to roster names,
whereas `seed.json` carries contact IDs) and, per note, its title, the full
text once every addition is in, and the roster names of the members who add to
it. A folder file lists its kind, the title tearleads derives for it, and its
attachment count (`imageCount`); one that members add to also lists the
owner's `fields` and `rows` and its `additions`, with roster names in place of
contact IDs.

## Household photos and checks

`canon/device/household.ts` owns the family photo metadata, fictional equipment
brands and identifiers, and tracker readings. `assets/household/` holds reviewed
photorealistic JPEGs and JSON provenance with the exact prompt, generation
model,
generation date, image and prompt SHA-256 hashes, and reference portrait hashes.
Detail photos also bind their source equipment image. Edited images retain
the previous generation prompt and image hash in `previousGeneration`.
These images were generated with Codex's built-in image tool; family
photos use the existing fictional portraits as face references. Regeneration
verifies these hashes and reference portraits, then derives image sizes before
constructing the seed; it never calls an image service.

The drill has two photos in the same logical `equipment-photos` slot. Tearleads
must append a distinct physical slot for each photo, preserving independent
replace/remove behavior. Its existing `receipt-image` slot remains separate.

Canon validation rejects invalid dates, unknown people, duplicate IDs/serials,
and invalid measurements. Genesis rejects missing, edited, or undersized photos.
The manifest covers seed JSON, expectations, and every attachment. Consumers
verify these hashes before writing any document and check the written rows and
attachment counts.
Expectations include every household image and inventory item plus the tracker
rows, so screenshots can assert visible fields and plotted points.

## Adopting it in tearleads

Schema version 2 requires the coordinated Tearleads consumer update: row
creation, repeatable equipment slots, integrity verification, and household
screenshot assertions. Older consumers cannot safely adopt this version.
The coordinated consumer
([Tearleads integration](https://github.com/a2f0/tearleads)) must demonstrate
a fresh encrypted restore with 24 blobs. Before shipping that consumer, run
its fresh-restore contract test and browser captures against the merged pin.

Update the commit pin for `@a2f0/continuity` in tearleads' root `package.json`
catalog and run `bun install`. Bun records the commit in `bun.lock`; rendered
specimens remain in this package instead of being copied into tearleads' Git
history.

The seeder reads `genesis/tearleads/seed.json` through package resolution and
loads attachments relative to that file. Its `continuitySeed.test.ts` contract
test checks document titles and image counts against `expectations.json`, and
the CLI's seed tests read every document back from a fresh device. The capture
runner reads `expectations.json` and waits for the synced images to decode.

Run `bun run build:website` in tearleads to seed the capture accounts, capture
the app, and stage the screenshots into the website. When adding a wallet kind,
register its projector and editor in tearleads before adopting the new pin,
and add its detail view to the screenshot capture and website gallery.

Each seeded equipment item also has a photorealistic purchase receipt in its
`receipt-image` slot. Canon owns the fictional merchant, date, receipt number,
and integer-cent amounts. Receipt sidecars bind those facts and the item's
make, model, and serial number with `receiptSha256`; changing them requires
regenerating and visually checking the receipt text.
Use `receiptFactsHash(item)` from
`src/genesis/householdFacts.ts` to compute the fingerprint. Product photos also
bind equipment type, make, model, and serial through `equipmentFactsHash(item)`
and the sidecar's `equipmentSha256`. Both functions hash explicit ordered field
lists, so reordering object keys does not invalidate a current image.
Receipts use the same
image integrity checks as household photos and have no specimen watermark.

Generated document artwork omits visible specimen marks and demo disclaimers.
Fictional issuers, non-payment card numbers, and reserved contact data remain
part of canon. `documentMarkings.test.ts` guards all wallet document faces,
record card and pharmacy label faces, and every seeded PDF against visible
specimen text returning.

Seeded PDFs are emitted by `src/render/pdf/` as uncompressed 7-bit ASCII PDF
1.4 files using PDF Standard 14 fonts (which tearleads' `pdfjs-dist` viewer
renders from its bundled `standard_fonts/` without host system fonts). They
contain no NUL bytes and stay small and diffable; `.gitattributes` marks
`genesis/tearleads/*.pdf -text` so line-ending conversion cannot shift byte
offsets in the PDF cross-reference table.

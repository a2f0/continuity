import type { SharedFolder, SharedRecord } from "../../src/canon/types";
import { LAKE_KESTREL_CABIN_ADDRESS } from "./places";
import { workFolder } from "./workFolder";

// Folders tearleads creates under Maya's root (including nested subfolders):
// - Family (Family: write; Health and Trips inherit write, Lake Kestrel adds Friends: read)
// - Family Photos (Family: write; Videos inherits write)
// - Work (private to Maya; nested Harborlight Studio)
// - Pepper (Family: write, Neighbors: read granted by co-admin Daniel Okafor)
// - Emergency Binder (Family: read)
// - Harborlight Shared (Work: write)
// - Porch Workshop (Family: read, Sam Whitfield: write granted by co-admin Daniel Okafor)
// - Gravel Routes (Marcus Bell: read — pure direct user grant)

// Records the family keeps together. Maya starts each one, and the others add
// to it under their own accounts, so its fields and rows have several authors.
const records: readonly SharedRecord[] = [
  {
    // The policy on Mom and Dad's house, filled in by whoever had the paper.
    // Maya initially enters her own agent before Carlos corrects it to Lena.
    id: "juniper-lane-home-insurance",
    kind: "insurance_policy",
    fields: {
      policyType: "home",
      insurer: "Cedar Hollow Mutual",
      planName: "Cascade Homeowner Plus",
      insured: "88 Juniper Lane, Cedar Hollow",
      agentName: "Nadia Kowalski",
      agentPhone: "(360) 555-0172",
    },
    attachments: {
      pdfs: ["juniper-lane-home-declarations-2026"],
    },
    additions: [
      {
        author: "rosa-reyes",
        fields: {
          policyNumber: "CHM-HO-2291-0457",
          policyholder: "Rosa and Carlos Reyes",
        },
      },
      {
        author: "carlos-reyes",
        fields: {
          agentName: "Lena Whitlock",
          agentPhone: "(360) 555-0164",
        },
      },
      {
        author: "daniel-okafor",
        fields: {
          effectiveDate: "2026-07-01",
          expirationDate: "2027-06-30",
        },
      },
    ],
  },
  {
    // Dad's readings: Maya logged his checkup, then he and Mom kept it up.
    id: "dad-blood-pressure",
    kind: "blood_pressure",
    fields: { trackerName: "Dad's Blood Pressure" },
    rows: [
      {
        measuredAt: "2026-08-18T10:15:00-07:00",
        systolic: "142",
        diastolic: "88",
        pulse: "76",
        notes: "Initial clinic checkup",
      },
      {
        measuredAt: "2026-09-08T10:15:00-07:00",
        systolic: "138",
        diastolic: "86",
        pulse: "74",
        notes: "Follow-up checkup",
      },
    ],
    additions: [
      {
        author: "carlos-reyes",
        rows: [
          {
            measuredAt: "2026-08-22T07:15:00-07:00",
            systolic: "140",
            diastolic: "87",
            pulse: "75",
            notes: "Before coffee",
          },
          {
            measuredAt: "2026-08-26T07:10:00-07:00",
            systolic: "139",
            diastolic: "86",
            pulse: "74",
            notes: "After morning walk",
          },
          {
            measuredAt: "2026-08-30T07:20:00-07:00",
            systolic: "137",
            diastolic: "85",
            pulse: "73",
            notes: "Before coffee",
          },
          {
            measuredAt: "2026-09-04T07:15:00-07:00",
            systolic: "136",
            diastolic: "85",
            pulse: "73",
            notes: "Morning reading",
          },
          {
            measuredAt: "2026-09-12T07:10:00-07:00",
            systolic: "134",
            diastolic: "84",
            pulse: "72",
            notes: "Before coffee",
          },
          {
            measuredAt: "2026-09-15T07:20:00-07:00",
            systolic: "133",
            diastolic: "83",
            pulse: "71",
            notes: "Before heading to boatyard",
          },
          {
            measuredAt: "2026-09-19T07:05:00-07:00",
            systolic: "131",
            diastolic: "82",
            pulse: "70",
            notes: "After the morning walk",
          },
        ],
      },
      {
        author: "rosa-reyes",
        rows: [
          {
            measuredAt: "2026-09-02T20:15:00-07:00",
            systolic: "135",
            diastolic: "84",
            pulse: "72",
            notes: "Evening, after dinner",
          },
          {
            measuredAt: "2026-09-10T20:20:00-07:00",
            systolic: "133",
            diastolic: "83",
            pulse: "71",
            notes: "Evening, seated five minutes",
          },
          {
            measuredAt: "2026-09-21T20:10:00-07:00",
            systolic: "130",
            diastolic: "81",
            pulse: "69",
            notes: "Quiet evening reading",
          },
          {
            measuredAt: "2026-09-24T20:30:00-07:00",
            systolic: "129",
            diastolic: "81",
            pulse: "69",
            notes: "Evening, seated five minutes",
          },
        ],
      },
      {
        author: "carlos-reyes",
        rows: [
          {
            measuredAt: "2026-09-27T07:10:00-07:00",
            systolic: "128",
            diastolic: "80",
            pulse: "68",
            notes: "Sunday morning",
          },
          {
            measuredAt: "2026-09-29T07:15:00-07:00",
            systolic: "127",
            diastolic: "80",
            pulse: "68",
            notes: "Before coffee",
          },
        ],
      },
    ],
  },
  {
    // The porch railing at Mom and Dad's, a job everyone has a piece of.
    id: "porch-railing",
    favorite: true,
    kind: "todo_list",
    fields: {
      listName: "Porch railing",
      description: "New cedar rails for the porch at Mom and Dad's",
    },
    rows: [
      {
        text: "Order cedar rails from Rowan Hardware",
        priority: "high",
        completedAt: "2026-09-21T12:40:00-07:00",
        assigneeContact: "maya-reyes",
      },
      {
        id: "install-weekend",
        text: "Book Sam for the install weekend",
        priority: "high",
        dueOffsetDays: "6",
        assigneeContact: "maya-reyes",
      },
    ],
    additions: [
      {
        author: "carlos-reyes",
        rows: [
          {
            text: "Measure the old railing",
            priority: "high",
            completedAt: "2026-09-19T16:20:00-07:00",
            assigneeContact: "carlos-reyes",
          },
          {
            parentRef: "install-weekend",
            text: "Pull the old rails and posts",
            priority: "medium",
            dueOffsetDays: "3",
            assigneeContact: "carlos-reyes",
          },
        ],
      },
      {
        author: "rosa-reyes",
        rows: [
          {
            text: "Pick the stain color",
            priority: "medium",
            completedAt: "2026-09-23T11:05:00-07:00",
            assigneeContact: "rosa-reyes",
            notes: "Harbor gray, to match the shutters",
          },
        ],
      },
      {
        author: "daniel-okafor",
        rows: [
          {
            text: "Borrow the miter saw from Sam",
            priority: "medium",
            completedAt: "2026-09-27T09:30:00-07:00",
            assigneeContact: "daniel-okafor",
          },
        ],
      },
      {
        author: "theo-reyes",
        rows: [
          {
            parentRef: "install-weekend",
            text: "Sand and stain the new rails",
            priority: "low",
            dueOffsetDays: "5",
            assigneeContact: "theo-reyes",
          },
        ],
      },
    ],
  },
  {
    // Daniel's Cascadia teaching credential kept in Family records.
    id: "daniel-teaching-credential",
    kind: "license",
    fields: {
      licenseType: "other",
      holderName: "Daniel Chidi Okafor",
      jurisdiction: "Cascadia",
      issuer: "Cascadia Professional Educator Board",
      issueDate: "2022-08-15",
      expirationDate: "2027-08-15",
    },
    additions: [
      {
        author: "daniel-okafor",
        fields: {
          licenseNumber: "CS-EDU-2022-61408",
        },
      },
    ],
  },
];

export const folders: readonly SharedFolder[] = [
  {
    name: "Family",
    icon: "theme:users-three",
    favorite: true,
    grants: [{ group: "Family", access: "write" }],
    notes: [
      {
        id: "thanksgiving",
        favorite: true,
        attachments: [{ kind: "photo", id: "family-porch" }],
        text: [
          "Thanksgiving at Mom's",
          "Thursday, November 26. Dinner at 4.",
          "- Maya: flan and the folding chairs",
        ].join("\n"),
        additions: [
          {
            author: "rosa-reyes",
            text: "- Rosa: turkey is ordered from Juniper Market; I'll pick it up Wednesday",
          },
          {
            author: "carlos-reyes",
            text: "- Carlos: firewood for the patio and I'll carve the turkey",
          },
          {
            author: "daniel-okafor",
            text: "- Daniel: cider, and I'll set up the long table",
          },
          {
            author: "theo-reyes",
            text: "- Theo: pumpkin empanadas and the playlist",
          },
        ],
      },
    ],
    records,
    passcodes: [
      {
        id: "juniper-lane-wifi",
        title: "88 Juniper Lane Wi-Fi",
        username: "JuniperLane-5G",
        password: "cedar-porch-flan-88",
        notes: "Router sits on the bookshelf in Mom and Dad's living room.",
        tags: ["family", "network"],
      },
    ],
    pdfs: ["juniper-lane-mortgage-2026-09"],
    calendars: [
      {
        id: "family-calendar",
        name: "Family",
        description: "Reyes and Okafor family schedule",
        color: "teal",
        timeZone: "America/Los_Angeles",
        events: [
          {
            title: "Sunday dinner at Mom & Dad's",
            start: {
              kind: "firstWeekdayOfMonth",
              weekday: 0,
              monthOffset: -1,
            },
            allDay: false,
            startTime: "17:30",
            endTime: "20:00",
            location: "88 Juniper Lane, Cedar Hollow",
            notes: "Theo's arroz con pollo; Maya brings flan",
            repeat: "weekly",
            exdates: [
              { kind: "firstWeekdayOfMonth", weekday: 0, monthOffset: 0 },
            ],
          },
          {
            title: "Climbing at Port Alder Gym",
            start: {
              kind: "firstWeekdayOfMonth",
              weekday: 2,
              monthOffset: -1,
            },
            allDay: false,
            startTime: "18:30",
            endTime: "20:00",
            location: "Port Alder Climbing Gym",
            notes: "Daniel and Sam",
            repeat: "weekly",
            repeatUntil: { kind: "monthDay", day: 28, monthOffset: 2 },
          },
          {
            title: "Saturday waterfront ride",
            start: {
              kind: "firstWeekdayOfMonth",
              weekday: 6,
              monthOffset: -1,
            },
            allDay: false,
            startTime: "08:00",
            endTime: "10:00",
            location: "Port Alder Waterfront",
            notes: "Maya and Marcus group ride",
            repeat: "weekly",
          },
          {
            title: "Pizza night with Hana",
            start: { kind: "offsetDays", days: -2 },
            allDay: false,
            startTime: "18:30",
            endTime: "21:00",
            location: "1427 Alder Crest Ave, Apt 3B",
            notes: "Homemade dough; Hana bringing salad",
          },
          {
            title: "Family check-in call",
            start: { kind: "offsetDays", days: 0 },
            allDay: false,
            startTime: "19:00",
            endTime: "19:30",
            notes: "Catch up with Mom, Dad, and Theo",
          },
          {
            title: "Pepper vet checkup",
            start: { kind: "offsetDays", days: 1 },
            allDay: false,
            startTime: "10:30",
            endTime: "11:15",
            location: "Alder Creek Animal Hospital",
            notes: "Annual checkup with Hana",
          },
          {
            title: "Porch railing fix with Dad & Sam",
            start: { kind: "offsetDays", days: 3 },
            allDay: false,
            startTime: "14:00",
            endTime: "16:00",
            location: "88 Juniper Lane, Cedar Hollow",
            notes: "Carlos and Sam measuring cedar rails",
          },
          {
            title: "Saltgrass Kitchen family supper",
            start: { kind: "monthDay", day: 5 },
            allDay: false,
            startTime: "18:30",
            endTime: "20:30",
            location: "Saltgrass Kitchen",
            notes: "Theo's tasting menu night",
          },
          {
            title: "Boatyard open house",
            start: { kind: "monthDay", day: 11 },
            allDay: false,
            startTime: "11:00",
            endTime: "14:00",
            location: "Port Alder Boatyard",
            notes: "Dad showing the restored wooden skiff",
          },
          {
            title: "Lake Kestrel cabin weekend",
            start: { kind: "monthDay", day: 13 },
            durationDays: 2,
            allDay: true,
            location: "Lake Kestrel, Cascadia",
            notes: "Hana watching Pepper; bring rain shells",
          },
          {
            title: "Harborlight design showcase",
            start: { kind: "monthDay", day: 18 },
            allDay: false,
            startTime: "17:00",
            endTime: "19:00",
            location: "Harborlight Studio",
            notes: "Maya presenting onboarding refresh",
          },
          {
            title: "Family game night",
            start: { kind: "monthDay", day: 22 },
            allDay: false,
            startTime: "19:00",
            endTime: "21:30",
            location: "88 Juniper Lane, Cedar Hollow",
            notes: "Dominoes and empanadas",
          },
          {
            title: "Monthly family dinner planning",
            start: { kind: "monthDay", day: 26 },
            allDay: false,
            startTime: "18:00",
            endTime: "19:00",
            location: "1427 Alder Crest Ave, Apt 3B",
            notes: "Coordinate menus and rides",
            repeat: "monthly",
          },
          {
            title: "Annual emergency kit & insurance review",
            start: { kind: "monthDay", day: 15 },
            allDay: true,
            location: "1427 Alder Crest Ave, Apt 3B",
            notes:
              "Check smoke detectors, water jugs, and annual policy renewals",
            repeat: "yearly",
          },
        ],
        additions: [
          {
            author: "daniel-okafor",
            events: [
              {
                title: "Chemistry lab prep night",
                start: { kind: "offsetDays", days: 2 },
                allDay: false,
                startTime: "19:00",
                endTime: "20:30",
                location: "Port Alder High School",
                notes: "Setting up titration kits for AP Chemistry",
              },
              {
                title: "Saturday farmers market with Pepper",
                start: { kind: "firstWeekdayOfMonth", weekday: 6 },
                allDay: false,
                startTime: "09:30",
                endTime: "11:00",
                location: "Port Alder Farmers Market",
                notes: "Grab apples, honey, and sourdough",
              },
            ],
          },
          {
            author: "rosa-reyes",
            events: [
              {
                title: "Dr. Osei follow-up appointment",
                start: { kind: "monthDay", day: 19 },
                allDay: false,
                startTime: "10:00",
                endTime: "11:00",
                location: "Cedar Hollow Community Clinic",
                notes: "Carlos driving; bring blood pressure log",
              },
            ],
          },
          {
            author: "carlos-reyes",
            events: [
              {
                title: "Wooden skiff sea trial",
                start: { kind: "monthDay", day: 21 },
                allDay: false,
                startTime: "13:00",
                endTime: "16:00",
                location: "Port Alder Boatyard",
                notes: "Testing new bilge pump and nav wiring",
              },
            ],
          },
        ],
      },
    ],
    folders: [
      {
        name: "Health",
        icon: "theme:heartbeat",
        grants: [],
        notes: [],
        records: [
          {
            // Mom's prescription at Juniper Pharmacy, referenced in Maya's Sunday dinner note.
            id: "rosa-lisinopril",
            kind: "medication",
            fields: {
              medicationName: "Lisinopril",
              strength: "10 mg",
              dosageForm: "Tablet",
              directions: "Take 1 tablet by mouth once daily in the morning",
              patientName: "Rosa María Reyes",
              prescriber: "Dr. Miriam Osei, MD",
              pharmacy: "Juniper Pharmacy",
              prescriptionNumber: "JP-2026-39214",
              startDate: "2026-01-15",
            },
            attachments: {
              label: true,
              pdfs: ["rosa-lisinopril-rx-2026"],
            },
            rows: [
              {
                takenAt: "2026-09-27T08:00",
                dose: "1 tablet",
                notes: "Picked up refill from Juniper Pharmacy",
              },
            ],
            additions: [
              {
                author: "rosa-reyes",
                rows: [
                  {
                    takenAt: "2026-09-28T07:45",
                    dose: "1 tablet",
                    notes: "With morning coffee",
                  },
                  {
                    takenAt: "2026-09-29T07:50",
                    dose: "1 tablet",
                    notes: "Morning dose",
                  },
                  {
                    takenAt: "2026-09-30T07:40",
                    dose: "1 tablet",
                    notes: "Before walk with Carlos",
                  },
                ],
              },
            ],
          },
          {
            id: "daniel-eyeglass-prescription",
            kind: "eyeglass_prescription",
            fields: {
              patientName: "Daniel Chidi Okafor",
              issueDate: "2026-04-14",
              expirationDate: "2028-04-14",
              rightSphere: "-3.00",
              rightCylinder: "-0.50",
              rightAxis: "180",
              leftSphere: "-2.75",
              leftCylinder: "-0.75",
              leftAxis: "5",
            },
            additions: [
              {
                author: "daniel-okafor",
                fields: {
                  prescriber: "Dr. Helen Cho, OD — Port Alder Vision Clinic",
                  pupillaryDistance: "65",
                },
              },
            ],
          },
        ],
        folders: [
          {
            // ContactContainerView hub for Rosa Reyes: links her contact card
            // (as primaryDocument) alongside her Lisinopril medication and care notes.
            name: "Mom",
            icon: "theme:user",
            grants: [],
            linkedDocuments: ["rosa-reyes", "rosa-lisinopril"],
            primaryDocument: "rosa-reyes",
            notes: [
              {
                id: "mom-care-notes",
                text: ({ record }) => {
                  const { pharmacy, prescriber } = record("rosa-lisinopril");
                  return [
                    "Mom's care & pharmacy notes",
                    `- Primary physician: ${prescriber} (Cedar Hollow Community Clinic)`,
                    `- Pharmacy: ${pharmacy} — automatic 90-day Lisinopril refills`,
                  ].join("\n");
                },
                additions: [
                  {
                    author: "rosa-reyes",
                    text: "- Rosa: blood pressure cuff stays in the hall linen closet",
                  },
                  {
                    author: "carlos-reyes",
                    text: "- Carlos: next checkup is on the Family calendar; I'm driving",
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        name: "Trips",
        icon: "theme:car",
        grants: [],
        notes: [],
        folders: [
          {
            name: "Lake Kestrel",
            icon: "theme:star",
            grants: [{ group: "Friends", access: "read" }],
            notes: [
              {
                id: "lake-kestrel-directions",
                text: [
                  "Lake Kestrel cabin directions",
                  LAKE_KESTREL_CABIN_ADDRESS,
                  "- Maya: lockbox is by the side porch; check-in after 3 PM",
                ].join("\n"),
                additions: [
                  {
                    author: "daniel-okafor",
                    text: "- Daniel: take the 1:15 PM Port Alder ferry if we want daylight for unloading",
                  },
                ],
              },
            ],
            records: [
              {
                id: "carlos-boating-license",
                kind: "license",
                fields: {
                  licenseType: "boating",
                  holderName: "Carlos Eduardo Reyes",
                  jurisdiction: "Cascadia",
                  issuer: "Cascadia Parks and Marine Board",
                  issueDate: "2024-06-30",
                  expirationDate: "2028-06-30",
                },
                attachments: {
                  cards: true,
                  pdfs: ["carlos-boating-certificate-2024"],
                },
                additions: [
                  {
                    author: "carlos-reyes",
                    fields: {
                      licenseNumber: "CS-BOAT-2406-8815",
                    },
                  },
                ],
              },
            ],
            genericFiles: ["lake-kestrel-cabin-checklist"],
          },
        ],
      },
    ],
  },
  {
    name: "Family Photos",
    icon: "theme:image",
    grants: [{ group: "Family", access: "write" }],
    notes: [],
    photos: ["family-dinner", "family-walk", "family-porch"],
    folders: [
      {
        name: "Videos",
        icon: "theme:file-video",
        grants: [],
        notes: [],
        videos: ["waterfront-walk-clip"],
      },
    ],
  },
  workFolder,
  {
    name: "Pepper",
    icon: "theme:folder-user",
    favorite: true,
    grants: [
      { group: "Family", access: "write" },
      { group: "Neighbors", access: "read", grantedBy: "daniel-okafor" },
    ],
    notes: [
      {
        id: "pepper-care-guide",
        text: ({ character }) => {
          const hana = character("hana-kobayashi");
          const vetClinic = hana.occupation?.organization;
          const vetPhone = hana.phones.find((p) => p.label === "work")?.number;
          if (!vetClinic || !vetPhone) {
            throw new Error("Missing Hana clinic or work phone in canon");
          }
          return [
            "Pepper care guide",
            "- Meals: 1 cup kibble at 7:30 AM and 5:30 PM (bin inside pantry)",
            `- Vet: Dr. ${hana.name.given} ${hana.name.family}, ${vetClinic} (${vetPhone})`,
          ].join("\n");
        },
        additions: [
          {
            author: "daniel-okafor",
            text: "- Daniel: harness and reflective leash hang by the front door; towels under the sink for rainy walks",
          },
        ],
      },
    ],
    passcodes: [
      {
        id: "alder-crest-spare-key",
        title: "Alder Crest spare key lockbox",
        password: "4829",
        notes: "Mounted under the courtyard bike rack; for Hana and family.",
        tags: ["home", "pet"],
      },
    ],
  },
  {
    name: "Emergency Binder",
    icon: "theme:shield-check",
    grants: [{ group: "Family", access: "read" }],
    linkedDocuments: ["cascadia-sound-health-insurance"],
    characterDocuments: [
      { character: "rosa-reyes", kind: "passport" },
      { character: "carlos-reyes", kind: "passport" },
      { character: "daniel-okafor", kind: "drivers_license" },
    ],
    notes: [
      {
        id: "emergency-contacts-and-shutoffs",
        text: ({ character }) => {
          const maya = character("maya-reyes");
          const rosa = character("rosa-reyes");
          const hana = character("hana-kobayashi");
          const hanaMobile = hana.phones.find(
            (p) => p.label === "mobile",
          )?.number;
          if (!hanaMobile) {
            throw new Error("Missing Hana mobile phone in canon");
          }
          const mayaStreet = [maya.address.street, maya.address.unit]
            .filter(Boolean)
            .join(", ");
          return [
            "Household emergency contacts & shutoffs",
            `- Apartment water shutoff: utility closet behind washer (${mayaStreet})`,
            `- Parents' home (${rosa.address.street}): main water valve in workshop north corner`,
            "- Out-of-area rally point: Port Alder Community Center on Bayfront Way",
            `- Pet backup contact: ${hana.name.given} ${hana.name.family} (${hanaMobile})`,
          ].join("\n");
        },
        additions: [],
      },
    ],
    passcodes: [
      {
        id: "emergency-go-bag-lock",
        title: "Fireproof binder lockbox",
        password: "61-04-28",
        notes: "Top shelf of hall closet; holds backup paper copies.",
        tags: ["emergency"],
      },
    ],
  },
  {
    name: "Harborlight Shared",
    icon: "theme:buildings",
    grants: [{ group: "Work", access: "write" }],
    notes: [
      {
        id: "harborlight-design-critique",
        text: [
          "Onboarding refresh critique notes",
          "- Maya: simplified Explorer and Calendar empty-state illustrations ready for review",
        ].join("\n"),
        additions: [
          {
            author: "priya-natarajan",
            text: "- Priya: copy reads clean; let's freeze tokens Thursday afternoon for engineering handoff",
          },
        ],
      },
    ],
    records: [
      {
        id: "q4-launch-checklist",
        kind: "todo_list",
        fields: {
          listName: "Q4 onboarding launch",
          description: "Shared Harborlight Studio milestone checklist",
        },
        rows: [
          {
            text: "Finalize empty-state vector assets",
            priority: "high",
            completedAt: "2026-09-29T15:30:00-07:00",
            assigneeContact: "maya-reyes",
          },
          {
            id: "publish-tokens",
            text: "Publish updated design tokens package",
            priority: "high",
            dueOffsetDays: "5",
            assigneeContact: "maya-reyes",
          },
        ],
        additions: [
          {
            author: "priya-natarajan",
            rows: [
              {
                text: "Sign off accessibility contrast audit",
                priority: "high",
                completedAt: "2026-09-30T11:15:00-07:00",
                assigneeContact: "priya-natarajan",
              },
              {
                parentRef: "publish-tokens",
                text: "Schedule engineering handoff walkthrough",
                priority: "medium",
                dueOffsetDays: "3",
                assigneeContact: "priya-natarajan",
              },
            ],
          },
        ],
      },
    ],
    genericFiles: ["harborlight-release-notes", "harborlight-brand-mark"],
  },
  {
    name: "Porch Workshop",
    icon: "theme:wrench",
    grants: [
      { group: "Family", access: "read" },
      {
        user: "sam-whitfield",
        access: "write",
        grantedBy: "daniel-okafor",
      },
    ],
    linkedDocuments: ["drill", "circular-saw"],
    notes: [
      {
        id: "porch-millwork-joinery",
        text: ({ character }) => {
          const rosa = character("rosa-reyes");
          const sam = character("sam-whitfield");
          const shop = sam.occupation?.organization;
          if (!shop) throw new Error("Missing Sam shop in canon");
          return [
            "Cedar porch millwork & joinery",
            `Site: ${rosa.address.street}, ${rosa.address.city} (Harbor gray stain to match the shutters).`,
            `- Maya: bringing the Alderforge drill and circular saw; lumber order is confirmed with Rowan Hardware`,
            `- Collaborator: ${sam.name.preferred ?? sam.name.given} ${sam.name.family} (${shop})`,
          ].join("\n");
        },
        additions: [
          {
            author: "sam-whitfield",
            text: "- Sam: I'll mill the 2x4 cedar cap rails in the Fernwood barn shop next week after Sunday's measurements and bring mortise jigs for install weekend",
          },
        ],
      },
    ],
    records: [
      {
        id: "porch-millwork-prep",
        kind: "todo_list",
        fields: {
          listName: "Porch millwork & shop prep",
          description: "Shop milling and hardware staging with Sam Whitfield",
        },
        rows: [
          {
            text: "Pick up 316 stainless ledger screws from Rowan Hardware",
            priority: "high",
            completedAt: "2026-09-28T14:15:00-07:00",
            assigneeContact: "maya-reyes",
          },
          {
            id: "shop-milling",
            text: "Stage cedar cap rails and mortise jigs for install weekend",
            priority: "high",
            dueOffsetDays: "9",
            assigneeContact: "maya-reyes",
          },
        ],
        additions: [
          {
            author: "sam-whitfield",
            rows: [
              {
                text: "Cut mortise-and-tenon layout jig in barn shop",
                priority: "medium",
                completedAt: "2026-09-30T16:45:00-07:00",
                assigneeContact: "sam-whitfield",
              },
              {
                parentRef: "shop-milling",
                text: "Plane and chamfer cedar top rails in barn shop",
                priority: "high",
                dueOffsetDays: "8",
                assigneeContact: "sam-whitfield",
              },
            ],
          },
        ],
      },
    ],
    genericFiles: ["porch-railing-cut-list"],
  },
  {
    name: "Gravel Routes",
    icon: "theme:push-pin",
    grants: [{ user: "marcus-bell", access: "read" }],
    linkedDocuments: ["lake-kestrel-loop", "bike-maintenance"],
    notes: [
      {
        id: "port-alder-ride-routes",
        text: ({ character }) => {
          const marcus = character("marcus-bell");
          const marcusPhone = marcus.phones.find(
            (p) => p.label === "mobile",
          )?.number;
          if (!marcusPhone) {
            throw new Error("Missing Marcus mobile phone in canon");
          }
          return [
            "Port Alder Saturday Ride Routes",
            `Shared read-only route pack for ${marcus.name.given} ${marcus.name.family} (${marcusPhone}).`,
            "- Waterfront to Cormorant Point (18.4 mi): rolling coastal tarmac + Fernwood Ridge gravel connector",
            "- Lake Kestrel Gravel Loop (12.7 mi, 1,040 ft): packed forest road; drop tires to 40/42 psi after rain",
            "- Post-ride espresso stop: Harbor Roasters on Wharf Street (Marcus still pitching tubeless)",
          ].join("\n");
        },
        additions: [],
      },
    ],
    genericFiles: ["port-alder-coastal-loop"],
    jsonFiles: ["gravel-tire-setup"],
  },
];

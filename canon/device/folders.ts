import type { SharedFolder, SharedRecord } from "../../src/canon/types";

// Folders tearleads creates under Maya's root. The Family group can write in
// Family (shared Thanksgiving plan, Family calendar, and the records below)
// and Family Photos (the shared family photo album container).

// Records the family keeps together. Maya starts each one, and the others add
// to it under their own accounts, so its fields and rows have several authors.
const records: readonly SharedRecord[] = [
  {
    // The policy on Mom and Dad's house, filled in by whoever had the paper.
    id: "juniper-lane-home-insurance",
    kind: "insurance_policy",
    fields: {
      policyType: "home",
      insurer: "Cedar Hollow Mutual",
      insured: "88 Juniper Lane, Cedar Hollow",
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
        measuredAt: "2026-09-08T10:15:00-07:00",
        systolic: "138",
        diastolic: "86",
        pulse: "74",
        notes: "Clinic checkup",
      },
    ],
    additions: [
      {
        author: "carlos-reyes",
        rows: [
          {
            measuredAt: "2026-09-12T07:10:00-07:00",
            systolic: "134",
            diastolic: "84",
            pulse: "72",
            notes: "Before coffee",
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
    kind: "todo_list",
    fields: {
      listName: "Porch railing",
      description: "New cedar rails for the porch at Mom and Dad's",
    },
    rows: [
      {
        text: "Order cedar rails from Rowan Hardware",
        completedAt: "2026-09-21T12:40:00-07:00",
      },
      { text: "Book Sam for the install weekend" },
    ],
    additions: [
      {
        author: "carlos-reyes",
        rows: [
          {
            text: "Measure the old railing",
            completedAt: "2026-09-19T16:20:00-07:00",
          },
          { text: "Pull the old rails and posts" },
        ],
      },
      {
        author: "rosa-reyes",
        rows: [
          {
            text: "Pick the stain color",
            completedAt: "2026-09-23T11:05:00-07:00",
            notes: "Harbor gray, to match the shutters",
          },
        ],
      },
      {
        author: "daniel-okafor",
        rows: [
          {
            text: "Borrow the miter saw from Sam",
            completedAt: "2026-09-27T09:30:00-07:00",
          },
        ],
      },
      {
        author: "theo-reyes",
        rows: [{ text: "Sand and stain the new rails" }],
      },
    ],
  },
];

export const folders: readonly SharedFolder[] = [
  {
    name: "Family",
    grants: [{ group: "Family", access: "write" }],
    notes: [
      {
        id: "thanksgiving",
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
        ],
      },
    ],
  },
  {
    name: "Family Photos",
    grants: [{ group: "Family", access: "write" }],
    notes: [],
    photos: ["family-dinner", "family-walk", "family-porch"],
  },
];

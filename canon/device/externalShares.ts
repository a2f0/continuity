import { formatMonthDay } from "../../src/canon/dates";
import type { ExternalShare } from "../../src/canon/types";

// Peer organizations sharing folders inbound with Maya Reyes, showcasing
// multi-organization switching (OrgSwitcher) and Shared with Me views across
// both read-write work spaces and read-only family archives.
export const externalShares: readonly ExternalShare[] = [
  {
    owner: "priya-natarajan",
    organizationName: "Harborlight Studio",
    folders: [
      {
        name: "Design System",
        icon: "theme:layout",
        access: "write",
        notes: [
          {
            id: "harborlight-token-guidelines",
            text: [
              "Harborlight token naming conventions",
              "- Semantic surface tokens first (canvas, card, elevated)",
              "- Keep contrast ratios >= 4.5:1 in both light and dark themes",
              "- Sync spacing tokens with engineering before each quarterly cut",
            ].join("\n"),
          },
        ],
        calendars: [
          {
            id: "harborlight-releases-calendar",
            name: "Harborlight Releases",
            description: "Shared Harborlight Studio release milestones",
            color: "purple",
            timeZone: "America/Los_Angeles",
            events: [
              {
                title: "Design tokens freeze",
                start: { kind: "offsetDays", days: 5 },
                allDay: false,
                startTime: "15:00",
                endTime: "16:00",
                location: "Harborlight Studio",
                notes: "Final token review before engineering handoff",
              },
              {
                title: "Q4 release candidate cut",
                start: { kind: "monthDay", day: 20 },
                allDay: true,
                location: "Harborlight Studio",
                notes: "Freeze UI changes for Q4 onboarding launch",
              },
              {
                title: "Monthly design system guild",
                start: { kind: "monthDay", day: 14 },
                allDay: false,
                startTime: "11:00",
                endTime: "12:00",
                location: "Harborlight Studio — Alder Room",
                notes: "Cross-team component review with Priya and Maya",
                repeat: "monthly",
              },
            ],
          },
        ],
        jsonFiles: ["harborlight-component-matrix"],
      },
      {
        name: "Studio Handbook",
        icon: "theme:book-open-user",
        access: "read",
        notes: [
          {
            id: "harborlight-studio-handbook",
            text: [
              "Harborlight Studio Handbook",
              "- Core collaboration hours: 10:00 AM – 3:00 PM Pacific",
              "- Design critiques run Thursdays at 2:00 PM in the Alder Room",
              "- Equipment and conference stipend renews each January",
            ].join("\n"),
          },
        ],
      },
    ],
  },
  {
    owner: "rosa-reyes",
    organizationName: "88 Juniper Lane",
    folders: [
      {
        name: "Family Estate",
        icon: "theme:shield-check",
        access: "read",
        notes: [
          {
            id: "juniper-lane-house-binder",
            text: [
              "88 Juniper Lane house records",
              "- Original deed and title insurance live in the safe deposit box at Alder Grove Bank",
              "- Roof replaced in 2022 by Cedar Ridge Roofing (15-year workmanship warranty)",
              "- Boiler serviced every October before winter rains",
            ].join("\n"),
          },
          {
            id: "aurelia-family-contacts",
            text: ({ character }) =>
              [
                "Aurelia family contacts",
                "- Tía Elena Reyes — Calle del Puerto 18, Aurelia, Utopia",
                `- Yearly video call every ${formatMonthDay(character("rosa-reyes").birthDate)} for Rosa's birthday`,
              ].join("\n"),
          },
        ],
      },
    ],
  },
];

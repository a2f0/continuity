import type { SharedFolder } from "../../src/canon/types";

// Maya's private Work folder (no group grants) and nested Harborlight Studio
// project folder, demonstrating private folders, nested hierarchy, a second
// calendar, .env variables, JSON design tokens, and a work to-do list.
export const workFolder: SharedFolder = {
  name: "Work",
  icon: "theme:building-office",
  grants: [],
  notes: [],
  calendars: [
    {
      id: "work-calendar",
      name: "Work",
      description: "Harborlight Studio design schedule",
      color: "blue",
      timeZone: "America/Los_Angeles",
      events: [
        {
          title: "Daily design sync",
          start: {
            kind: "firstWeekdayOfMonth",
            weekday: 1,
            monthOffset: -1,
          },
          allDay: false,
          startTime: "09:15",
          endTime: "09:30",
          location: "Harborlight Studio",
          notes: "Quick morning unblock on onboarding refresh",
          repeat: "weekdays",
          exdates: [
            { kind: "firstWeekdayOfMonth", weekday: 1, monthOffset: 0 },
          ],
          repeatUntil: { kind: "monthDay", day: 28, monthOffset: 3 },
        },
        {
          title: "Design standup",
          start: {
            kind: "firstWeekdayOfMonth",
            weekday: 1,
            monthOffset: -1,
          },
          allDay: false,
          startTime: "09:30",
          endTime: "10:00",
          location: "Harborlight Studio",
          notes: "Weekly sync with Priya and engineering",
          repeat: "weekly",
        },
        {
          title: "1:1 with Priya",
          start: {
            kind: "firstWeekdayOfMonth",
            weekday: 3,
            monthOffset: -1,
          },
          allDay: false,
          startTime: "14:00",
          endTime: "14:30",
          location: "Harborlight Studio — Alder Room",
          notes: "Onboarding refresh milestones and Q4 planning",
          repeat: "weekly",
        },
        {
          title: "Design systems office hours",
          start: {
            kind: "firstWeekdayOfMonth",
            weekday: 4,
            monthOffset: -1,
          },
          allDay: false,
          startTime: "15:00",
          endTime: "16:00",
          location: "Harborlight Studio",
          notes: "Token updates and accessibility reviews",
          repeat: "weekly",
        },
        {
          title: "Onboarding critique",
          start: { kind: "offsetDays", days: 2 },
          allDay: false,
          startTime: "11:00",
          endTime: "12:00",
          location: "Harborlight Studio",
          notes: "Walk through reworked empty states and offline illustrations",
        },
        {
          title: "Engineering redlines handoff",
          start: { kind: "offsetDays", days: 4 },
          allDay: false,
          startTime: "13:30",
          endTime: "14:30",
          location: "Harborlight Studio",
          notes: "Finalize specs and design tokens for sprint pickup",
        },
        {
          title: "Quarterly design retrospective",
          start: { kind: "monthDay", day: 25 },
          allDay: false,
          startTime: "16:00",
          endTime: "17:00",
          location: "Harborlight Studio",
          notes: "Review shipped UX metrics with Priya",
          repeat: "monthly",
          repeatInterval: 3,
        },
      ],
    },
  ],
  folders: [
    {
      name: "Harborlight Studio",
      icon: "theme:layout",
      grants: [],
      notes: [],
      envFiles: ["harborlight-env"],
      jsonFiles: ["harborlight-design-tokens"],
      records: [
        {
          id: "onboarding-refresh",
          kind: "todo_list",
          fields: {
            listName: "Onboarding refresh",
            description: "Q4 empty-state and offline UX tasks for Priya",
          },
          rows: [
            {
              text: "Audit sync status copy across mobile and desktop",
              priority: "high",
              completedAt: "2026-09-29T16:10:00-07:00",
              assigneeContact: "maya-reyes",
            },
            {
              id: "rework-empty-states",
              text: "Rework empty states before Thursday review",
              priority: "high",
              dueOffsetDays: "2",
              assigneeContact: "maya-reyes",
              notes: "Focus on Explorer and Calendar first-run prompts",
            },
            {
              parentRef: "rework-empty-states",
              text: "Export SVG illustrations for offline mode",
              priority: "medium",
              dueOffsetDays: "0",
              assigneeContact: "maya-reyes",
            },
            {
              text: "Deliver redlines and design tokens to engineering",
              priority: "high",
              dueOffsetDays: "4",
              assigneeContact: "maya-reyes",
            },
          ],
          additions: [],
        },
      ],
    },
  ],
};

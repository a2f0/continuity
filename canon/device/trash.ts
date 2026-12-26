import type { DeviceTrash } from "../../src/canon/types";

// Soft-deleted documents placed in Maya's organization Trash container so
// Tearleads showcases Trash browsing, restore flows, and Search's Include Trash
// filter without cluttering active folders.
export const trash: DeviceTrash = {
  notes: [
    {
      id: "old-cabin-packing-draft",
      text: [
        "Old 2025 cabin packing draft",
        "Superseded by the 2026 Lake Kestrel weekend packing list.",
        "- Remember to check the old tent poles before lending them to Sam",
      ].join("\n"),
    },
  ],
  passcodes: [
    {
      id: "old-apartment-wifi-2024",
      title: "Old apartment Wi-Fi (2024)",
      username: "AlderHarbor-Old",
      password: "driftwood-2024-old",
      notes: "Previous router before upgrading apartment fiber service.",
      tags: ["archive", "network"],
    },
  ],
};

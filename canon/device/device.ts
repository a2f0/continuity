import type { Device } from "../../src/canon/types";
import { externalShares } from "./externalShares";
import { files } from "./files";
import { folders } from "./folders";
import { household } from "./household";
import { notes } from "./notes";
import { passcodes } from "./passcodes";
import { pdfs } from "./pdfs";
import { records } from "./records";
import { trash } from "./trash";

// Maya's phone: what a fresh tearleads install is seeded with.
export const device: Device = {
  household,
  owner: "maya-reyes",
  tearleads: {
    // tearleads' screenshot run signs in with this phrase from the seed.
    identitySeedPhrase:
      "furnace very nurse royal tourist connect just slim furnace very nurse royal tourist connect just slim furnace very nurse royal tourist connect just spring",
    organizationName: "Reyes-Okafor Household",
    favoriteWallet: ["drivers_license"],
    // Maya's address-book groups: Family, Work, Friends, and Neighbors.
    groups: ["Family", "Work", "Friends", "Neighbors"],
    // Daniel Okafor co-administers the Reyes-Okafor Household organization.
    admins: ["daniel-okafor"],
    folders,
    trash,
    externalShares,
  },
  addressBook: [
    { character: "rosa-reyes", nickname: "Mom", labels: ["Family"] },
    { character: "carlos-reyes", nickname: "Dad", labels: ["Family"] },
    { character: "daniel-okafor", labels: ["Family"] },
    { character: "theo-reyes", labels: ["Family"] },
    { character: "priya-natarajan", labels: ["Work"] },
    { character: "sam-whitfield", labels: ["Friends"] },
    { character: "hana-kobayashi", labels: ["Neighbors"] },
    { character: "marcus-bell", labels: ["Friends"] },
  ],
  notes,
  passcodes,
  pdfs,
  records,
  files,
  wallet: ["drivers_license", "passport", "birth_certificate", "credit_card"],
};

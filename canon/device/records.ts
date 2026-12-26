import type { PersonalRecord } from "../../src/canon/types";
import { mayaReyes } from "../characters/mayaReyes";
import { household } from "./household";

const ridgeway = household.vehicles?.find(
  (vehicle) => vehicle.id === "vespera-ridgeway",
);
if (!ridgeway) throw new Error("Missing Vespera Ridgeway vehicle fixture.");
const mayaAddress = [
  mayaReyes.address.street,
  mayaReyes.address.unit,
  mayaReyes.address.city,
  `${mayaReyes.address.region} ${mayaReyes.address.postalCode}`,
]
  .filter(Boolean)
  .join(", ");

// Maya's personal structured documents in her root vault: health, auto,
// renters, and dental insurance policies, fishing license, eyeglass
// prescription, daily allergy medication with intake log, and her Lake Kestrel
// weekend to-do list.
export const records: readonly PersonalRecord[] = [
  {
    id: "cascadia-sound-health-insurance",
    favorite: true,
    kind: "insurance_policy",
    fields: {
      policyType: "health",
      insurer: "Cascadia Sound",
      planName: "Gold PPO Family",
      policyNumber: "CSH-PPO-884120",
      memberId: "CSH904817263",
      groupNumber: "GRP-HLS-4410",
      rxBin: "610494",
      rxPcn: "CSHRX01",
      rxGroup: "RXHLS2026",
      policyholder: "Maya Elena Reyes",
      insured: "Maya Elena Reyes, Daniel Chidi Okafor",
      effectiveDate: "2026-01-01",
      expirationDate: "2027-12-31",
      agentName: "Nadia Kowalski",
      agentPhone: "(360) 555-0172",
    },
    attachments: {
      cards: true,
      pdfs: ["cascadia-sound-health-benefits-2026"],
    },
  },
  {
    id: "vespera-ridgeway-auto-insurance",
    kind: "insurance_policy",
    fields: {
      policyType: "auto",
      insurer: "Cedar Hollow Mutual",
      planName: "Cascadia Comprehensive Auto",
      policyNumber: "CHM-AU-7421-9083",
      policyholder: "Maya Elena Reyes, Daniel Chidi Okafor",
      insured: `${ridgeway.year} ${ridgeway.make} ${ridgeway.model} (VIN ${ridgeway.vin})`,
      effectiveDate: "2026-04-01",
      expirationDate: "2027-10-01",
      agentName: "Lena Whitlock",
      agentPhone: "(360) 555-0164",
    },
    attachments: {
      cards: true,
    },
  },
  {
    id: "alder-crest-renters-insurance",
    kind: "insurance_policy",
    fields: {
      policyType: "renters",
      insurer: "Cedar Hollow Mutual",
      planName: "Coastal Apartment Renters",
      policyNumber: "CHM-RN-3108-5541",
      policyholder: "Maya Elena Reyes",
      insured: mayaAddress,
      effectiveDate: "2026-02-01",
      expirationDate: "2027-08-01",
      agentName: "Lena Whitlock",
      agentPhone: "(360) 555-0164",
    },
  },
  {
    id: "cascadia-sound-dental-insurance",
    kind: "insurance_policy",
    fields: {
      policyType: "dental",
      insurer: "Cascadia Sound",
      planName: "Bright Harbor Dental PPO",
      policyNumber: "CSD-PPO-441092",
      memberId: "CSD904817263",
      groupNumber: "GRP-HLS-4410",
      policyholder: "Maya Elena Reyes",
      insured: "Maya Elena Reyes, Daniel Chidi Okafor",
      effectiveDate: "2026-01-01",
      expirationDate: "2027-12-31",
      agentName: "Nadia Kowalski",
      agentPhone: "(360) 555-0172",
    },
    attachments: {
      cards: true,
    },
  },
  {
    id: "cascadia-fishing-license",
    kind: "license",
    fields: {
      licenseType: "fishing",
      holderName: "Maya Elena Reyes",
      jurisdiction: "Cascadia",
      issuer: "Cascadia Department of Fish and Wildlife",
      licenseNumber: "CS-FSH-2026-48192",
      customerId: "WILD-8041927",
      residency: "resident",
      privileges: "Freshwater trout, coastal salmon stamp",
      issueDate: "2026-04-01",
      expirationDate: "2027-10-31",
    },
    attachments: {
      cards: true,
    },
  },
  {
    id: "maya-eyeglass-prescription",
    kind: "eyeglass_prescription",
    fields: {
      patientName: "Maya Elena Reyes",
      prescriber: "Dr. Helen Cho, OD — Port Alder Vision Clinic",
      issueDate: "2026-03-10",
      expirationDate: "2028-03-10",
      rightSphere: "-2.25",
      rightCylinder: "-0.75",
      rightAxis: "175",
      rightAdd: "+0.00",
      rightPrism: "None",
      leftSphere: "-2.00",
      leftCylinder: "-0.50",
      leftAxis: "10",
      leftAdd: "+0.00",
      leftPrism: "None",
      pupillaryDistance: "62",
    },
  },
  {
    id: "maya-cetirizine",
    kind: "medication",
    fields: {
      medicationName: "Cetirizine",
      strength: "10 mg",
      dosageForm: "Tablet",
      directions: "Take 1 tablet by mouth once daily during pollen season",
      patientName: "Maya Elena Reyes",
      prescriber: "Dr. Aris Patel, MD",
      pharmacy: "Juniper Pharmacy",
      prescriptionNumber: "JP-2026-44108",
      startDate: "2026-09-01",
      endDate: "2026-11-30",
    },
    attachments: {
      label: true,
      pdfs: ["maya-cetirizine-rx-2026"],
    },
    rows: [
      {
        takenAt: "2026-09-25T08:05",
        dose: "1 tablet",
        notes: "Before morning walk",
      },
      {
        takenAt: "2026-09-26T08:15",
        dose: "1 tablet",
        notes: "Before waterfront walk",
      },
      {
        takenAt: "2026-09-27T08:20",
        dose: "1 tablet",
        notes: "With breakfast",
      },
      {
        takenAt: "2026-09-28T07:55",
        dose: "1 tablet",
        notes: "Before commute",
      },
      {
        takenAt: "2026-09-29T08:00",
        dose: "1 tablet",
        notes: "Morning",
      },
      {
        takenAt: "2026-09-30T08:05",
        dose: "1 tablet",
        notes: "Morning with tea",
      },
    ],
  },
  {
    id: "lake-kestrel-prep",
    kind: "todo_list",
    fields: {
      listName: "Lake Kestrel weekend prep",
      description: "Checklist for the cabin weekend with Daniel and Pepper",
    },
    rows: [
      {
        text: "Confirm cabin lockbox code",
        priority: "high",
        completedAt: "2026-09-24T18:15:00-07:00",
        assigneeContact: "maya-reyes",
        notes: "Host emailed the code to Daniel",
      },
      {
        text: "Confirm Hana is free to watch Pepper",
        priority: "high",
        completedAt: "2026-09-26T10:20:00-07:00",
        assigneeContact: "maya-reyes",
      },
      {
        id: "bike-check",
        text: "Check gravel tire pressure and brake pads",
        priority: "high",
        dueOffsetDays: "1",
        assigneeContact: "maya-reyes",
        notes: "Marcus recommended 42 psi for wet gravel",
      },
      {
        parentRef: "bike-check",
        text: "Inspect front and rear brake pad wear",
        priority: "medium",
        dueOffsetDays: "-1",
        assigneeContact: "maya-reyes",
      },
      {
        parentRef: "bike-check",
        text: "Pack spare tubes and CO2 cartridges",
        priority: "low",
        dueOffsetDays: "0",
        assigneeContact: "maya-reyes",
      },
      {
        text: "Pack rain shells and USB bike lights",
        priority: "medium",
        dueOffsetDays: "2",
        assigneeContact: "maya-reyes",
        notes: "Charge front and rear lights overnight",
      },
      {
        text: "Pick up coffee beans from Harbor Roasters",
        priority: "low",
        dueOffsetDays: "3",
        assigneeContact: "maya-reyes",
      },
      {
        text: "Water balcony herbs and check mail",
        priority: "low",
        dueOffsetDays: "4",
        assigneeContact: "maya-reyes",
        repeat: "weekly",
        lastCompletedAt: "2026-10-01T08:00:00-07:00",
      },
    ],
  },
];

import type { Character } from "../../src/canon/types";

export const carlosReyes: Character = {
  id: "carlos-reyes",
  name: { given: "Carlos", middle: "Eduardo", family: "Reyes" },
  sex: "M",
  pronouns: "he/him",
  birthDate: "1961-10-18",
  birthPlace: "Aurelia, Utopia",
  appearance: {
    heightCm: 176,
    weightKg: 81,
    eyes: "BRO",
    hair: "GRY",
    skinTone: "#bc855f",
    hairColor: "#7c7773",
    hairStyle: "short",
    facialHair: "mustache",
    clothing: "#365043",
    description:
      "Latino man with warm tan skin weathered by outdoor work, short wavy salt-and-pepper hair combed neatly to the side, a trimmed salt-and-pepper mustache, warm brown eyes with crow's feet, an easy closed-mouth smile, wearing a forest green collared overshirt over a heather gray crewneck tee",
  },
  address: {
    street: "88 Juniper Lane",
    city: "Cedar Hollow",
    region: "CS",
    postalCode: "98432",
    country: "USA",
  },
  phones: [{ label: "mobile", number: "(360) 555-0121" }],
  emails: [{ label: "personal", address: "carlos.reyes@inbox.example" }],
  occupation: {
    title: "Marine Electrician",
    organization: "Port Alder Boatyard",
    workAddress: {
      street: "14 Drydock Lane",
      city: "Port Alder",
      region: "CS",
      postalCode: "98470",
      country: "USA",
    },
  },
  bio: "Carlos grew up in Aurelia, Utopia, where he met Rosa and worked on harbor ferries before moving the family to Cascadia in 1998. He has wired fishing boats and wooden skiffs at Port Alder Boatyard for twenty-five years, keeps an orderly workshop behind the house on Juniper Lane, and has been waiting patiently for Sam Whitfield to help replace the porch railing.",
  signature: { font: "dawning-of-a-new-day", text: "Carlos E. Reyes" },
  relationships: [
    { to: "rosa-reyes", kind: "spouse" },
    { to: "maya-reyes", kind: "child" },
    { to: "theo-reyes", kind: "child" },
  ],
  documents: {
    driversLicense: {
      jurisdiction: "cascadia",
      number: "R384-6192-7740",
      class: "C",
      issued: "2024-09-12",
      documentDiscriminator: "2409124829CS3",
      donor: true,
    },
    passport: {
      issuer: "utopia",
      number: "UD2948163",
      issued: "2022-04-15",
    },
  },
};

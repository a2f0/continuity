import { formatMonthDay } from "../../src/canon/dates";
import type { Note } from "../../src/canon/types";
import { LAKE_KESTREL_CABIN_ADDRESS } from "./places";

// Maya's notes. A note's title is its first line. Notes that mention canon
// facts read them from the context, so a birthday change cannot leave a note
// saying something else.
export const notes: readonly Note[] = [
  {
    id: "design-review",
    favorite: true,
    attachments: [{ kind: "generic", id: "harborlight-brand-mark" }],
    text: [
      "Design review: onboarding refresh",
      "Priya wants the empty states reworked before Thursday.",
      "- Simplify the sync status copy",
      "- New illustrations for offline mode",
      "- Redlines to engineering by Friday",
    ].join("\n"),
  },
  {
    id: "sunday-dinner",
    text: ({ record }) => {
      const { pharmacy } = record("rosa-lisinopril");
      return [
        "Sunday dinner at Mom's",
        "- Bring the flan; Theo is making arroz con pollo",
        `- Pick up Mom's prescription at ${pharmacy}`,
        "- Ask Sam about the porch railing (again)",
      ].join("\n");
    },
  },
  {
    id: "gift-ideas",
    text: ({ character }) =>
      [
        "Gift ideas",
        `- Theo (${formatMonthDay(character("theo-reyes").birthDate)}): Japanese whetstone set`,
        `- Mom (${formatMonthDay(character("rosa-reyes").birthDate)}): framed print of Aurelia harbor`,
        `- Dad (${formatMonthDay(character("carlos-reyes").birthDate)}): brass marine tide clock`,
        `- Daniel (${formatMonthDay(character("daniel-okafor").birthDate)}): new climbing shoes, size 11`,
      ].join("\n"),
  },
  {
    id: "lake-kestrel-weekend",
    text: [
      "Packing list: Lake Kestrel weekend",
      "- Passport and driver's license",
      "- Bike helmet, lights, spare tube",
      "- Rain shells",
      "- Pepper's food and leash (Hana can keep him if the cabin says no dogs)",
    ].join("\n"),
  },
  {
    id: "bike-maintenance",
    text: [
      "Bike maintenance",
      "- Chain replaced at 2,140 mi (August)",
      "- Marcus says go tubeless before gravel season",
      "- Check brake pads before the Lake Kestrel ride",
    ].join("\n"),
  },
  {
    id: "cascadia-coast-trip-guide",
    text: ({ character, record }) => {
      const hana = character("hana-kobayashi");
      const hanaMobile = hana.phones.find((p) => p.label === "mobile")?.number;
      if (!hanaMobile) throw new Error("Missing Hana mobile phone in canon");
      const { licenseNumber, privileges } = record("cascadia-fishing-license");
      if (!licenseNumber || !privileges) {
        throw new Error("Missing fishing license details in canon");
      }
      return [
        "Cascadia Coast & Lake Kestrel Trip Guide",
        "",
        "## 1. Ferry & Driving Route",
        "- Leave Port Alder by 12:40 PM to make the 1:15 PM Sound Crossing ferry.",
        "- Fill up the Ridgeway before boarding; Cedar Ridge station closes at 7 PM.",
        "- Take Highway 114 north past Fernwood, then turn right onto Cedar Point Road.",
        "- Last 1.8 miles are packed gravel; keep speed under 20 mph after rain.",
        "",
        "## 2. Cabin Arrival & Utilities",
        `- Address: ${LAKE_KESTREL_CABIN_ADDRESS}`,
        "- Side-porch lockbox holds two keys; spare key stays inside by the woodstove.",
        "- Main water shutoff is under the utility bench beside the hot water heater.",
        "- Woodstove draft stays half-open until the cedar kindling catches cleanly.",
        "- Cell signal drops near the north cove; offline maps and GPX route are saved.",
        "",
        "## 3. Gravel Loops & Water Access",
        "- Lake Kestrel Gravel Loop: 12.7 mi, 1,040 ft climb (GPX file in root vault).",
        "- South Overlook turnaround has potable water and bike racks near the dock.",
        "- Morning paddle on the cove is calmest before 9:30 AM before bay wind picks up.",
        `- Fishing license #${licenseNumber} (${privileges}) must be carried on the dock.`,
        "- Rinse salt spray and mud off chains and derailleurs before stowing bikes.",
        "",
        "## 4. Provisions & Town Stops",
        "- Harbor Roasters whole-bean espresso (two 12 oz bags) and oat milk.",
        "- Cedar Hollow Market on the way north for sourdough, apples, and trout fillets.",
        "- Pack cast iron skillet, French press, matches, and extra headlamp batteries.",
        "- Leave two gallons of drinking water in the trunk for trailhead refills.",
        "",
        "## 5. Pet Care & Emergency Contacts",
        `- Pepper stays with ${hana.name.given} (${hanaMobile}) if cabin rules change.`,
        "- Nearest urgent care: Fernwood Valley Clinic, 18 miles south on Highway 114.",
        "- Cascadia Parks & Marine Board office phone is on Dad's boating certificate PDF.",
        "- Roadside assistance and auto insurance card are stored in the root vault.",
        "",
        "## 6. Departure Checklist",
        "- Empty ash pan into the metal bucket outside and latch the flue.",
        "- Strip sheets into the laundry hamper, run the dishwasher, and wipe counters.",
        "- Pack out all food scraps so raccoons stay away from the porch steps.",
        "- Lock back slider, verify heat is set to 55 F, and return both keys to lockbox.",
      ].join("\n");
    },
  },
];

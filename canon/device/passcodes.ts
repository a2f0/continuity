import type { Passcode } from "../../src/canon/types";

// Maya's password manager: the household's door, safe, and network codes.
export const passcodes: readonly Passcode[] = [
  {
    id: "garage-door",
    title: "Garage door",
    password: "7302",
    notes: "Keypad left of the garage door; press Enter after the code.",
    tags: ["home"],
  },
  {
    id: "home-safe",
    title: "Home safe",
    password: "28-61-03",
    notes: "Bedroom closet safe. Passports and the spare car key live here.",
    tags: ["home"],
  },
  {
    id: "building-door",
    title: "Building door",
    password: "4417#",
    tags: ["home"],
  },
  {
    id: "storage-unit",
    title: "Storage unit 22-B",
    password: "3-9-14",
    notes: "Combination padlock; turn right first.",
    tags: ["home"],
  },
  {
    id: "guest-wifi",
    title: "Guest Wi-Fi",
    username: "AlderCrest-3B",
    password: "pepper-loves-the-beach",
    tags: ["home", "network"],
  },
  {
    id: "alarm-system",
    title: "Alarm system",
    username: "maya.reyes",
    password: "2580",
    url: "https://account.kestrelwatch.example",
    notes: "Kestrel Watch panel by the front door.",
    tags: ["home"],
    attributes: [
      { name: "Monitoring account", value: "KW-20817" },
      { name: "Duress code", value: "2581", protected: true },
    ],
  },
  {
    id: "harborlight-sso",
    title: "Harborlight Studio SSO",
    username: "maya@harborlight.example",
    password: "alder-fern-724-harbor!",
    url: "https://sso.harborlight.example",
    otp: "otpauth://totp/Harborlight%20Studio:maya%40harborlight.example?secret=JBSWY3DPEHPK3PXP&issuer=Harborlight%20Studio",
    expirationDate: "2027-10-01",
    notes: "Quarterly rotation; hardware backup key lives in the home safe.",
    tags: ["work", "sso"],
    attributes: [
      { name: "Recovery email", value: "maya.reyes@inbox.example" },
      { name: "Backup code", value: "HLS-9482-7104", protected: true },
    ],
  },
];

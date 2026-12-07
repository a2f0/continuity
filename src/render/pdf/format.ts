import type { IsoDate, PostalAddress } from "../../canon/types";

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function parseDateParts(iso: IsoDate): readonly [number, number, number] {
  const [year = 0, month = 1, day = 1] = iso.split("-").map(Number);
  return [year, month, day];
}

export function formatLongDate(iso: IsoDate): string {
  const [year, month, day] = parseDateParts(iso);
  return `${MONTHS_LONG[month - 1] ?? ""} ${day}, ${year}`;
}

export function formatShortDate(iso: IsoDate): string {
  const [year, month, day] = parseDateParts(iso);
  return `${MONTHS_SHORT[month - 1] ?? ""} ${day}, ${year}`;
}

export function formatMonthDay(iso: IsoDate): string {
  const [, month, day] = parseDateParts(iso);
  return `${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
}

export function formatMonthRange(startIso: IsoDate, endIso: IsoDate): string {
  const [startYear, startMonth] = parseDateParts(startIso);
  const [endYear, endMonth] = parseDateParts(endIso);
  const startName = MONTHS_LONG[startMonth - 1] ?? "";
  const endName = MONTHS_LONG[endMonth - 1] ?? "";
  if (startYear === endYear && startMonth === endMonth) {
    return `${startName} ${startYear}`;
  }
  return startYear === endYear
    ? `${startName} \u2013 ${endName} ${endYear}`
    : `${startName} ${startYear} \u2013 ${endName} ${endYear}`;
}

function formatUnsignedDollars(absCents: number): string {
  const dollars = Math.floor(absCents / 100);
  const cents = String(absCents % 100).padStart(2, "0");
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/gu, ",");
  return `$${grouped}.${cents}`;
}

export function formatCents(cents: number): string {
  const body = formatUnsignedDollars(Math.abs(cents));
  return cents < 0 ? `-${body}` : body;
}

export function formatSignedCents(cents: number): string {
  const body = formatUnsignedDollars(Math.abs(cents));
  return cents < 0 ? `-${body}` : `+${body}`;
}

export function formatAddressLines(address: PostalAddress): readonly string[] {
  const street = address.unit
    ? `${address.street}, ${address.unit}`
    : address.street;
  return [street, `${address.city}, ${address.region} ${address.postalCode}`];
}

/** Deterministic PDF `/CreationDate` value from an ISO offset timestamp. */
export function formatPdfDate(issuedAt: string): string {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(Z|([+-])(\d{2}):(\d{2}))$/u.exec(
      issuedAt,
    );
  if (!match) {
    throw new Error(`Invalid ISO offset timestamp: ${issuedAt}`);
  }
  const [, year, month, day, hour, minute, second, zone, sign, tzH, tzM] =
    match;
  const suffix = zone === "Z" ? "Z" : `${sign}${tzH}'${tzM}'`;
  return `D:${year}${month}${day}${hour}${minute}${second}${suffix}`;
}

import { describe, expect, test } from "bun:test";
import {
  formatAddressLines,
  formatCents,
  formatLongDate,
  formatMonthDay,
  formatMonthRange,
  formatPdfDate,
  formatShortDate,
  formatSignedCents,
} from "./format";

describe("PDF format helpers", () => {
  test("formats dates and month ranges", () => {
    expect(formatLongDate("2026-09-01")).toBe("September 1, 2026");
    expect(formatShortDate("2026-09-01")).toBe("Sep 1, 2026");
    expect(formatMonthDay("2026-09-01")).toBe("09/01");
    expect(formatMonthRange("2026-07-01", "2026-09-15")).toBe(
      "July \u2013 September 2026",
    );
    expect(formatMonthRange("2026-09-01", "2026-09-30")).toBe("September 2026");
    expect(formatMonthRange("2025-11-01", "2026-02-01")).toBe(
      "November 2025 \u2013 February 2026",
    );
  });

  test("formats unsigned and signed dollar amounts from integer cents", () => {
    expect(formatCents(0)).toBe("$0.00");
    expect(formatCents(184605)).toBe("$1,846.05");
    expect(formatCents(-61230)).toBe("-$612.30");
    expect(formatSignedCents(384500)).toBe("+$3,845.00");
    expect(formatSignedCents(-215000)).toBe("-$2,150.00");
  });

  test("formats addresses with and without unit numbers", () => {
    expect(
      formatAddressLines({
        street: "1427 Alder Crest Ave",
        unit: "Apt 3B",
        city: "Port Alder",
        region: "CS",
        postalCode: "98471",
        country: "USA",
      }),
    ).toEqual(["1427 Alder Crest Ave, Apt 3B", "Port Alder, CS 98471"]);
    expect(
      formatAddressLines({
        street: "88 Juniper Lane",
        city: "Cedar Hollow",
        region: "CS",
        postalCode: "98432",
        country: "USA",
      }),
    ).toEqual(["88 Juniper Lane", "Cedar Hollow, CS 98432"]);
  });

  test("formats PDF /CreationDate for UTC and explicit offsets and rejects invalid timestamps", () => {
    expect(formatPdfDate("2026-10-01T08:00:00Z")).toBe("D:20261001080000Z");
    expect(formatPdfDate("2026-09-25T09:15:30-07:00")).toBe(
      "D:20260925091530-07'00'",
    );
    expect(formatPdfDate("2026-09-25T09:15:30+02:30")).toBe(
      "D:20260925091530+02'30'",
    );
    expect(() => formatPdfDate("2026-09-25")).toThrow(
      "Invalid ISO offset timestamp",
    );
  });
});

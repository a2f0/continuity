import { isIsoDate } from "../dates";
import type { Household } from "../householdTypes";
import type { World } from "../types";
import { checkReceipts } from "./receipts";

export function checkHousehold(world: World): string[] {
  const { photos, equipment, weight, bloodPressure } = world.device.household;
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const item of [...photos, ...equipment]) {
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(item.id)) {
      problems.push(`household: invalid id ${item.id}`);
    }
    if (ids.has(item.id)) {
      problems.push(`household: duplicate id ${item.id}`);
    }
    ids.add(item.id);
  }
  const equipmentPhotos = new Set(
    equipment.flatMap((item) => [
      ...item.photos,
      ...(item.receipt ? [item.receipt.image] : []),
    ]),
  );
  for (const photo of photos) {
    if (equipmentPhotos.has(photo.id))
      problems.push(`household: conflicting photo id ${photo.id}`);
    checkDate(photo.capturedAt, world.asOf, problems);
    if (
      !photo.fileName.trim() ||
      !photo.characters.length ||
      new Set(photo.characters).size !== photo.characters.length ||
      photo.characters.some(
        (id) => !world.characters.some((person) => person.id === id),
      )
    )
      problems.push(`household: invalid family photo ${photo.id}`);
  }
  problems.push(
    ...checkEquipment(equipment),
    ...checkReceipts(equipment, world.asOf),
  );
  for (const rows of [weight, bloodPressure]) {
    const times = new Set<string>();
    for (const row of rows) {
      checkDate(row.measuredAt, world.asOf, problems);
      if (times.has(row.measuredAt))
        problems.push(`household: duplicate measurement ${row.measuredAt}`);
      times.add(row.measuredAt);
    }
    if (!rows.length) problems.push("household: tracker needs readings");
  }
  return [...problems, ...checkMeasurements(world.device.household)];
}

function checkMeasurements({ weight, bloodPressure }: Household): string[] {
  const problems: string[] = [];
  for (const row of weight) {
    if (
      !/^\d+(?:\.\d{1,2})?$/u.test(row.weight) ||
      Number(row.weight) < 1 ||
      Number(row.weight) > 1500 ||
      !["kg", "lb"].includes(row.unit)
    )
      problems.push("household: invalid weight reading");
  }
  for (const row of bloodPressure) {
    if (!isBloodPressureReading(row))
      problems.push("household: invalid blood pressure reading");
  }
  return problems;
}

/** Whole numbers in a plausible range, with systolic above diastolic. */
export function isBloodPressureReading(row: {
  readonly systolic?: string | undefined;
  readonly diastolic?: string | undefined;
  readonly pulse?: string | undefined;
}): boolean {
  return (
    [row.systolic, row.diastolic, row.pulse].every(
      (value) =>
        value !== undefined &&
        /^\d+$/u.test(value) &&
        Number(value) >= 1 &&
        Number(value) <= 400,
    ) && Number(row.systolic) > Number(row.diastolic)
  );
}

/** A calendar date and wall-clock time with an explicit UTC offset. */
export function isOffsetTimestamp(value: string): boolean {
  return (
    isIsoDate(value.slice(0, 10)) &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/u.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

function checkDate(value: string, asOf: string, problems: string[]): void {
  if (!isOffsetTimestamp(value))
    problems.push(`household: invalid timestamp ${value}`);
  if (value.slice(0, 10) > asOf) {
    problems.push(`household: future timestamp ${value}`);
  }
}

function checkEquipment(equipment: Household["equipment"]): string[] {
  const problems: string[] = [];
  const serials = new Set<string>();
  const photoIds = new Set<string>();
  for (const item of equipment) {
    if (
      ![item.make, item.model, item.serialNumber, item.equipmentType].every(
        (value) => value.trim(),
      ) ||
      serials.has(item.serialNumber)
    )
      problems.push(
        `household: incomplete equipment or duplicate serial ${item.id}`,
      );
    serials.add(item.serialNumber);
    if (
      !item.photos.length ||
      new Set(item.photos).size !== item.photos.length ||
      item.photos.some((id) => photoIds.has(id)) ||
      item.photos.some((id) => !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(id))
    )
      problems.push(`household: invalid equipment photos ${item.id}`);
    for (const id of item.photos) photoIds.add(id);
  }
  return problems;
}

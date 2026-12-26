import { isIsoDate } from "../dates";
import type { Household, Vehicle } from "../householdTypes";
import type { World } from "../types";
import { checkReceipts } from "./receipts";

const YEAR_PATTERN = /^\d{4}$/u;
const VIN_PATTERN = /^[A-Za-z0-9]{1,17}$/u;
const AMOUNT_PATTERN = /^\d+(?:\.\d{1,2})?$/u;
const CURRENCY_PATTERN = /^[A-Z]{3}$/u;
const READING_PATTERN = /^\d+(?:\.\d{1,2})?$/u;

export function checkHousehold(world: World): string[] {
  const {
    photos,
    equipment,
    vehicles = [],
    weight,
    bloodPressure,
  } = world.device.household;
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const item of [...photos, ...equipment, ...vehicles]) {
    if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(item.id)) {
      problems.push(`household: invalid id ${item.id}`);
    }
    if (ids.has(item.id)) {
      problems.push(`household: duplicate id ${item.id}`);
    }
    ids.add(item.id);
  }
  const itemPhotos = new Set([
    ...equipment.flatMap((item) => [
      ...item.photos,
      ...(item.receipt ? [item.receipt.image] : []),
    ]),
    ...vehicles.flatMap((vehicle) => vehicle.photos),
  ]);
  for (const photo of photos) {
    if (itemPhotos.has(photo.id))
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
    ...checkVehicles(world, vehicles, equipment),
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
    if (item.warrantyYears !== undefined) {
      if (
        !Number.isInteger(item.warrantyYears) ||
        item.warrantyYears < 1 ||
        item.warrantyYears > 25 ||
        !item.receipt
      ) {
        problems.push(`household: invalid warrantyYears ${item.id}`);
      }
    }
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

function hasValidVehicleFields(vehicle: Vehicle): boolean {
  return (
    YEAR_PATTERN.test(vehicle.year) &&
    Number(vehicle.year) >= 1886 &&
    Boolean(vehicle.make.trim()) &&
    Boolean(vehicle.model.trim()) &&
    VIN_PATTERN.test(vehicle.vin) &&
    Boolean(vehicle.licensePlate.trim()) &&
    Boolean(vehicle.registrationRegion.trim()) &&
    Boolean(vehicle.seller.trim())
  );
}

function checkVehicleServiceLog(
  world: World,
  vehicle: Vehicle,
  where: string,
): string[] {
  const problems: string[] = [];
  for (const entry of vehicle.serviceLog) {
    const valid =
      isIsoDate(entry.serviceDate) &&
      entry.serviceDate <= world.asOf &&
      READING_PATTERN.test(entry.odometer) &&
      (entry.odometerUnit === "mi" || entry.odometerUnit === "km") &&
      Boolean(entry.work.trim()) &&
      Boolean(entry.provider.trim()) &&
      AMOUNT_PATTERN.test(entry.cost) &&
      CURRENCY_PATTERN.test(entry.currency);
    if (!valid) {
      problems.push(`${where}: invalid service log entry ${entry.serviceDate}`);
    }
  }
  return problems;
}

function checkSingleVehicle(
  world: World,
  vehicle: Vehicle,
  usedPhotos: Set<string>,
  regPdfs: ReadonlyMap<string, string>,
  titlePdfs: ReadonlyMap<string, string>,
): string[] {
  const problems: string[] = [];
  const where = `vehicle ${vehicle.id}`;
  if (!hasValidVehicleFields(vehicle)) {
    problems.push(`${where}: incomplete or invalid vehicle fields`);
  }
  if (
    !isIsoDate(vehicle.expirationDate) ||
    !isIsoDate(vehicle.purchaseDate) ||
    vehicle.purchaseDate > world.asOf
  ) {
    problems.push(`${where}: invalid vehicle dates`);
  }
  if (
    !AMOUNT_PATTERN.test(vehicle.purchasePrice) ||
    !CURRENCY_PATTERN.test(vehicle.purchaseCurrency)
  ) {
    problems.push(`${where}: invalid purchase price or currency`);
  }
  if (
    vehicle.photos.length === 0 ||
    new Set(vehicle.photos).size !== vehicle.photos.length ||
    vehicle.photos.some(
      (id) =>
        usedPhotos.has(id) || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u.test(id),
    )
  ) {
    problems.push(`${where}: invalid vehicle photos`);
  }
  for (const id of vehicle.photos) usedPhotos.add(id);
  if (vehicle.registrationPdf !== undefined) {
    const ownerVehicleId = regPdfs.get(vehicle.registrationPdf);
    if (ownerVehicleId === undefined) {
      problems.push(
        `${where}: unknown registrationPdf ${vehicle.registrationPdf}`,
      );
    } else if (ownerVehicleId !== vehicle.id) {
      problems.push(
        `${where}: registrationPdf ${vehicle.registrationPdf} belongs to another vehicle`,
      );
    }
  }
  if (vehicle.titlePdf !== undefined) {
    const ownerVehicleId = titlePdfs.get(vehicle.titlePdf);
    if (ownerVehicleId === undefined) {
      problems.push(`${where}: unknown titlePdf ${vehicle.titlePdf}`);
    } else if (ownerVehicleId !== vehicle.id) {
      problems.push(
        `${where}: titlePdf ${vehicle.titlePdf} belongs to another vehicle`,
      );
    }
  }
  problems.push(...checkVehicleServiceLog(world, vehicle, where));
  return problems;
}

function checkVehicles(
  world: World,
  vehicles: readonly Vehicle[],
  equipment: Household["equipment"],
): string[] {
  const problems: string[] = [];
  const vins = new Set<string>();
  const plates = new Set<string>();
  const usedPhotos = new Set(
    equipment.flatMap((item) => [
      ...item.photos,
      ...(item.receipt ? [item.receipt.image] : []),
    ]),
  );
  const regPdfs = new Map(
    world.device.pdfs
      .filter((pdf) => pdf.kind === "vehicle_registration")
      .map((pdf) => [pdf.id, pdf.vehicleId]),
  );
  const titlePdfs = new Map(
    world.device.pdfs
      .filter((pdf) => pdf.kind === "vehicle_title")
      .map((pdf) => [pdf.id, pdf.vehicleId]),
  );
  for (const vehicle of vehicles) {
    const where = `vehicle ${vehicle.id}`;
    if (vins.has(vehicle.vin)) problems.push(`${where}: duplicate VIN`);
    vins.add(vehicle.vin);
    if (plates.has(vehicle.licensePlate))
      problems.push(`${where}: duplicate licensePlate`);
    plates.add(vehicle.licensePlate);
    problems.push(
      ...checkSingleVehicle(world, vehicle, usedPhotos, regPdfs, titlePdfs),
    );
  }
  return problems;
}

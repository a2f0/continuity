import { ageOn, isIsoDate } from "../dates";
import {
  allFolders,
  allRecords,
  legalName,
  mergedRecordFields,
} from "../derive";
import type {
  BankStatementPdf,
  InsuranceDeclarationsPdf,
  LegalFilingPdf,
  LicenseCertificatePdf,
  MortgageStatementPdf,
  PharmacyPrescriptionPdf,
  SeededPdf,
  VehicleRegistrationPdf,
  VehicleTitlePdf,
} from "../pdfTypes";
import type { Character, PostalAddress, World } from "../types";
import { isOffsetTimestamp } from "./household";
import { duplicates } from "./identifiers";

const PHONE_PATTERN = /^\(\d{3}\) 555-01\d{2}$/;
const RESERVED_DOMAIN =
  /^(?:(?:[a-z0-9-]+\.)+(?:example|test)|(?:[a-z0-9-]+\.)*example\.(?:com|net|org))$/;
const RATE_PATTERN = /^\d+(?:\.\d{1,3})?$/;
const MIN_BANK_TRANSACTIONS = 10;
const MAX_BANK_TRANSACTIONS = 18;
const MAX_DEBIT_CATEGORIES = 10;
const MAX_MORTGAGE_ACTIVITY = 7;
const MINIMUM_CEREMONY_AGE = 18;

function sameAddress(a: PostalAddress, b: PostalAddress): boolean {
  return (
    a.street === b.street &&
    (a.unit ?? "") === (b.unit ?? "") &&
    a.city === b.city &&
    a.region === b.region &&
    a.postalCode === b.postalCode &&
    a.country === b.country
  );
}

function checkBase(
  pdf: SeededPdf,
  phone: string,
  website: string,
  asOf: string,
): string[] {
  const problems: string[] = [];
  const where = `pdf ${pdf.id}`;
  if (!pdf.fileName.trim() || !pdf.fileName.endsWith(".pdf")) {
    problems.push(`${where}: fileName must be a non-empty .pdf name`);
  }
  if (!isOffsetTimestamp(pdf.issuedAt)) {
    problems.push(`${where}: invalid issuedAt timestamp ${pdf.issuedAt}`);
  } else if (pdf.issuedAt.slice(0, 10) > asOf) {
    problems.push(`${where}: issuedAt ${pdf.issuedAt} is after story date`);
  }
  if (!PHONE_PATTERN.test(phone)) {
    problems.push(`${where}: phone ${phone} must use the 555-01XX range`);
  }
  if (!RESERVED_DOMAIN.test(website)) {
    problems.push(
      `${where}: website ${website} must use a reserved RFC 2606 domain`,
    );
  }
  return problems;
}

function checkBankTransactions(pdf: BankStatementPdf): string[] {
  const problems: string[] = [];
  const where = `pdf ${pdf.id}`;
  if (
    pdf.transactions.length < MIN_BANK_TRANSACTIONS ||
    pdf.transactions.length > MAX_BANK_TRANSACTIONS
  ) {
    problems.push(
      `${where}: bank statement needs ${MIN_BANK_TRANSACTIONS} to ${MAX_BANK_TRANSACTIONS} transactions`,
    );
  }
  let previousDate = "";
  const debitCategories = new Set<string>();
  for (const tx of pdf.transactions) {
    if (
      !isIsoDate(tx.date) ||
      tx.date < pdf.periodStart ||
      tx.date > pdf.periodEnd ||
      tx.date < previousDate ||
      !tx.description.trim() ||
      !tx.category.trim() ||
      !Number.isSafeInteger(tx.amountCents) ||
      tx.amountCents === 0
    ) {
      problems.push(`${where}: invalid transaction on ${tx.date}`);
    }
    if (tx.amountCents < 0) debitCategories.add(tx.category);
    previousDate = tx.date;
  }
  if (debitCategories.size > MAX_DEBIT_CATEGORIES) {
    problems.push(
      `${where}: bank statement may have at most ${MAX_DEBIT_CATEGORIES} debit categories`,
    );
  }
  return problems;
}

function checkBankStatement(world: World, pdf: BankStatementPdf): string[] {
  const problems = checkBase(pdf, pdf.phone, pdf.website, world.asOf);
  const where = `pdf ${pdf.id}`;
  const holder = world.characters.find((person) => person.id === pdf.holder);
  if (!holder) {
    problems.push(`${where}: unknown account holder ${pdf.holder}`);
  } else if (!holder.documents.creditCard) {
    problems.push(`${where}: holder ${pdf.holder} has no bank card issuer`);
  }
  if (
    ![
      pdf.accountType,
      pdf.statementNumber,
      pdf.branchAddress,
      pdf.depositInsurer,
    ].every((v) => v.trim())
  ) {
    problems.push(`${where}: required bank statement text field is blank`);
  }
  if (!pdf.routingNumber.startsWith("0000")) {
    problems.push(`${where}: routingNumber must start with 0000`);
  }
  if (!pdf.accountNumber.startsWith("0000")) {
    problems.push(`${where}: accountNumber must start with 0000`);
  }
  if (!isIsoDate(pdf.periodStart) || !isIsoDate(pdf.periodEnd)) {
    problems.push(`${where}: statement period dates must be valid ISO dates`);
  } else if (pdf.periodStart > pdf.periodEnd || pdf.periodEnd > world.asOf) {
    problems.push(`${where}: statement period is out of range`);
  }
  if (!Number.isSafeInteger(pdf.openingBalanceCents)) {
    problems.push(`${where}: openingBalanceCents must be an integer`);
  }
  return [...problems, ...checkBankTransactions(pdf)];
}

function checkMortgageBorrowersAndPolicy(
  world: World,
  pdf: MortgageStatementPdf,
): string[] {
  const problems: string[] = [];
  const where = `pdf ${pdf.id}`;
  const people = pdf.borrowers
    .map((id) => world.characters.find((person) => person.id === id))
    .filter((person) => person !== undefined);
  const [primary, ...others] = people;
  if (
    pdf.borrowers.length === 0 ||
    new Set(pdf.borrowers).size !== pdf.borrowers.length ||
    people.length !== pdf.borrowers.length ||
    !primary
  ) {
    problems.push(`${where}: invalid borrowers list`);
  } else if (
    others.some((other) => !sameAddress(primary.address, other.address))
  ) {
    problems.push(
      `${where}: borrowers must share the mortgaged property address`,
    );
  }
  const policyRecord = allFolders(world.device.tearleads.folders)
    .flatMap((folder) => folder.records ?? [])
    .find(
      (record) =>
        record.id === pdf.insuranceRecordId &&
        record.kind === "insurance_policy",
    );
  if (!policyRecord) {
    problems.push(
      `${where}: unknown insurance policy record ${pdf.insuranceRecordId}`,
    );
  } else {
    const { insurer, policyNumber, expirationDate } =
      mergedRecordFields(policyRecord);
    if (!insurer?.trim() || !policyNumber?.trim() || !expirationDate?.trim()) {
      problems.push(
        `${where}: insurance policy record ${pdf.insuranceRecordId} is missing insurer, policyNumber, or expirationDate`,
      );
    }
  }
  if (
    ![
      pdf.servicer,
      pdf.servicerAddress,
      pdf.taxAuthority,
      pdf.loanNumber,
      pdf.loanType,
    ].every((v) => v.trim())
  ) {
    problems.push(`${where}: required mortgage statement text field is blank`);
  }
  return problems;
}

function checkMortgageNumbersAndActivity(
  pdf: MortgageStatementPdf,
  statementDate: string,
): string[] {
  const problems: string[] = [];
  const where = `pdf ${pdf.id}`;
  const centsFields = [
    pdf.principalBalanceCents,
    pdf.escrowBalanceCents,
    pdf.principalDueCents,
    pdf.interestDueCents,
    pdf.escrowDueCents,
    pdf.annualInsuranceCents,
    pdf.annualPropertyTaxCents,
    pdf.ytdPrincipalCents,
    pdf.ytdInterestCents,
    pdf.ytdEscrowCents,
  ];
  if (centsFields.some((value) => !Number.isSafeInteger(value) || value <= 0)) {
    problems.push(`${where}: mortgage cent amounts must be positive integers`);
  }
  if (
    pdf.annualInsuranceCents + pdf.annualPropertyTaxCents !==
    pdf.escrowDueCents * 12
  ) {
    problems.push(
      `${where}: annual insurance and tax must equal 12 monthly escrow payments`,
    );
  }
  if (
    pdf.activity.length === 0 ||
    pdf.activity.length > MAX_MORTGAGE_ACTIVITY
  ) {
    problems.push(
      `${where}: mortgage statement needs 1 to ${MAX_MORTGAGE_ACTIVITY} activity entries`,
    );
  }
  let previousDate = "";
  for (const entry of pdf.activity) {
    const invalidDate =
      !isIsoDate(entry.date) ||
      entry.date > statementDate ||
      entry.date < previousDate;
    const invalidTax =
      entry.kind === "tax_escrow" &&
      (!entry.description.trim() ||
        !Number.isSafeInteger(entry.amountCents) ||
        entry.amountCents >= 0 ||
        -entry.amountCents > pdf.annualPropertyTaxCents);
    if (invalidDate || invalidTax) {
      problems.push(`${where}: invalid activity entry on ${entry.date}`);
    }
    previousDate = entry.date;
  }
  return problems;
}

function checkMortgageStatement(
  world: World,
  pdf: MortgageStatementPdf,
): string[] {
  const problems = [
    ...checkBase(pdf, pdf.phone, pdf.website, world.asOf),
    ...checkMortgageBorrowersAndPolicy(world, pdf),
  ];
  const where = `pdf ${pdf.id}`;
  const statementDate = pdf.issuedAt.slice(0, 10);
  if (!RATE_PATTERN.test(pdf.interestRatePercent)) {
    problems.push(`${where}: invalid interestRatePercent`);
  }
  if (
    !isIsoDate(statementDate) ||
    !isIsoDate(pdf.paymentDueDate) ||
    pdf.paymentDueDate < statementDate ||
    !isIsoDate(pdf.maturityDate) ||
    pdf.maturityDate <= pdf.paymentDueDate
  ) {
    problems.push(`${where}: mortgage statement dates are out of range`);
  }
  return [...problems, ...checkMortgageNumbersAndActivity(pdf, statementDate)];
}

function checkLegalFilingDates(
  world: World,
  pdf: LegalFilingPdf,
  participants: readonly Character[],
): string[] {
  const where = `pdf ${pdf.id}`;
  const filedDate = pdf.issuedAt.slice(0, 10);
  if (
    !isIsoDate(pdf.ceremonyDate) ||
    !isIsoDate(filedDate) ||
    pdf.ceremonyDate > filedDate ||
    filedDate > world.asOf
  ) {
    return [`${where}: filing dates are out of range`];
  }
  return participants
    .filter(
      (person) =>
        ageOn(person.birthDate, pdf.ceremonyDate) < MINIMUM_CEREMONY_AGE,
    )
    .map(
      (person) =>
        `${where}: ${person.id} was under ${MINIMUM_CEREMONY_AGE} on ${pdf.ceremonyDate}`,
    );
}

function checkLegalFiling(world: World, pdf: LegalFilingPdf): string[] {
  const problems = checkBase(pdf, pdf.phone, pdf.website, world.asOf);
  const where = `pdf ${pdf.id}`;
  if (!world.jurisdictions.some((item) => item.id === pdf.jurisdiction)) {
    problems.push(`${where}: unknown jurisdiction ${pdf.jurisdiction}`);
  }
  const [firstId, secondId] = pdf.spouses;
  const first = world.characters.find((person) => person.id === firstId);
  const second = world.characters.find((person) => person.id === secondId);
  const married =
    first &&
    second &&
    first.id !== second.id &&
    first.relationships.some(
      (rel) => rel.to === second.id && rel.kind === "spouse",
    );
  if (!married) {
    problems.push(`${where}: spouses must be distinct married characters`);
  }
  const [w1, w2] = pdf.witnesses;
  const partyIds = new Set<string>(pdf.spouses);
  const witnessPeople = pdf.witnesses
    .map((id) => world.characters.find((person) => person.id === id))
    .filter((person) => person !== undefined);
  if (
    w1 === w2 ||
    witnessPeople.length !== pdf.witnesses.length ||
    pdf.witnesses.some((id) => partyIds.has(id))
  ) {
    problems.push(`${where}: witnesses must be distinct non-party characters`);
  }
  const participants = [first, second, ...witnessPeople].filter(
    (person) => person !== undefined,
  );
  problems.push(...checkLegalFilingDates(world, pdf, participants));
  if (
    ![
      pdf.county,
      pdf.office,
      pdf.officeAddress,
      pdf.instrumentNumber,
      pdf.bookVolume,
      pdf.docketNumber,
      pdf.ceremonyLocation,
      pdf.officiant,
      pdf.clerkName,
      pdf.statuteReference,
    ].every((value) => value.trim())
  ) {
    problems.push(`${where}: required legal filing text field is blank`);
  }
  return problems;
}

function checkVehicleRegistration(
  world: World,
  pdf: VehicleRegistrationPdf,
): string[] {
  const problems = checkBase(pdf, pdf.phone, pdf.website, world.asOf);
  const where = `pdf ${pdf.id}`;
  if (!world.jurisdictions.some((item) => item.id === pdf.jurisdiction)) {
    problems.push(`${where}: unknown jurisdiction ${pdf.jurisdiction}`);
  }
  const vehicle = (world.device.household.vehicles ?? []).find(
    (item) => item.id === pdf.vehicleId,
  );
  if (!vehicle) {
    problems.push(`${where}: unknown vehicle ${pdf.vehicleId}`);
  } else if (vehicle.registrationPdf !== pdf.id) {
    problems.push(
      `${where}: vehicle ${pdf.vehicleId} does not reference registrationPdf ${pdf.id}`,
    );
  }
  const people = pdf.owners
    .map((id) => world.characters.find((person) => person.id === id))
    .filter((person) => person !== undefined);
  const [primary, ...others] = people;
  if (
    pdf.owners.length === 0 ||
    new Set(pdf.owners).size !== pdf.owners.length ||
    people.length !== pdf.owners.length ||
    !primary
  ) {
    problems.push(`${where}: invalid owners list`);
  } else if (
    others.some((other) => !sameAddress(primary.address, other.address))
  ) {
    problems.push(`${where}: owners must share an address`);
  }
  if (
    ![
      pdf.registrationNumber,
      pdf.bodyStyle,
      pdf.color,
      pdf.plateClass,
      pdf.office,
      pdf.officeAddress,
    ].every((value) => value.trim())
  ) {
    problems.push(`${where}: required registration text field is blank`);
  }
  return problems;
}

function checkVehicleTitle(world: World, pdf: VehicleTitlePdf): string[] {
  const problems = checkBase(pdf, pdf.phone, pdf.website, world.asOf);
  const where = `pdf ${pdf.id}`;
  if (!world.jurisdictions.some((item) => item.id === pdf.jurisdiction)) {
    problems.push(`${where}: unknown jurisdiction ${pdf.jurisdiction}`);
  }
  const vehicle = (world.device.household.vehicles ?? []).find(
    (item) => item.id === pdf.vehicleId,
  );
  if (!vehicle) {
    problems.push(`${where}: unknown vehicle ${pdf.vehicleId}`);
  } else {
    if (vehicle.titlePdf !== pdf.id) {
      problems.push(
        `${where}: vehicle ${pdf.vehicleId} does not reference titlePdf ${pdf.id}`,
      );
    }
    if (
      isIsoDate(vehicle.purchaseDate) &&
      pdf.issuedAt.slice(0, 10) < vehicle.purchaseDate
    ) {
      problems.push(
        `${where}: title issuedAt ${pdf.issuedAt} precedes vehicle purchaseDate ${vehicle.purchaseDate}`,
      );
    }
  }
  const people = pdf.owners
    .map((id) => world.characters.find((person) => person.id === id))
    .filter((person) => person !== undefined);
  const [primary, ...others] = people;
  if (
    pdf.owners.length === 0 ||
    new Set(pdf.owners).size !== pdf.owners.length ||
    people.length !== pdf.owners.length ||
    !primary
  ) {
    problems.push(`${where}: invalid owners list`);
  } else if (
    others.some((other) => !sameAddress(primary.address, other.address))
  ) {
    problems.push(`${where}: owners must share an address`);
  }
  if (
    ![
      pdf.titleNumber,
      pdf.bodyStyle,
      pdf.color,
      pdf.odometerAtPurchase,
      pdf.titleStatus,
      pdf.lienholder,
      pdf.office,
      pdf.officeAddress,
      pdf.directorName,
    ].every((value) => value.trim())
  ) {
    problems.push(`${where}: required title text field is blank`);
  }
  return problems;
}

function checkAttachedRecord(
  world: World,
  where: string,
  pdfId: string,
  recordId: string,
  expectedKind: "insurance_policy" | "medication" | "license",
  requiredKeys: readonly string[],
): {
  readonly problems: string[];
  readonly fields?: Readonly<Record<string, string>>;
} {
  const record = allRecords(world).find(
    (item) => item.id === recordId && item.kind === expectedKind,
  );
  if (!record) {
    return {
      problems: [`${where}: unknown ${expectedKind} record ${recordId}`],
    };
  }
  const problems: string[] = [];
  if (!record.attachments?.pdfs?.includes(pdfId)) {
    problems.push(`${where}: record ${recordId} does not attach PDF ${pdfId}`);
  }
  const fields =
    "additions" in record ? mergedRecordFields(record) : record.fields;
  const missing = requiredKeys.filter((key) => !fields[key]?.trim());
  if (missing.length > 0) {
    problems.push(
      `${where}: record ${recordId} is missing required fields: ${missing.join(", ")}`,
    );
  }
  return { problems, fields };
}

function checkRecordCharacterName(
  world: World,
  where: string,
  role: "patient" | "holder",
  characterId: string,
  recordName: string | undefined,
  fieldLabel: string,
): string[] {
  const person = world.characters.find((item) => item.id === characterId);
  if (!person) return [`${where}: unknown ${role} ${characterId}`];
  if (recordName && recordName !== legalName(person)) {
    return [
      `${where}: ${role} ${characterId} (${legalName(person)}) does not match record ${fieldLabel} "${recordName}"`,
    ];
  }
  return [];
}

function checkInsuranceDeclarations(
  world: World,
  pdf: InsuranceDeclarationsPdf,
): string[] {
  const where = `pdf ${pdf.id}`;
  const attached = checkAttachedRecord(
    world,
    where,
    pdf.id,
    pdf.recordId,
    "insurance_policy",
    [
      "insurer",
      "policyType",
      "planName",
      "policyNumber",
      "policyholder",
      "insured",
      "effectiveDate",
      "expirationDate",
      "agentName",
      "agentPhone",
    ],
  );
  const problems = [
    ...checkBase(pdf, pdf.phone, pdf.website, world.asOf),
    ...attached.problems,
  ];
  if (
    ![pdf.documentHeading, pdf.insurerAddress].every((value) => value.trim())
  ) {
    problems.push(`${where}: required declarations text field is blank`);
  }
  if (
    !Number.isSafeInteger(pdf.annualPremiumCents) ||
    pdf.annualPremiumCents <= 0 ||
    !Number.isSafeInteger(pdf.deductibleCents) ||
    pdf.deductibleCents < 0
  ) {
    problems.push(`${where}: invalid premium or deductible cents`);
  }
  const linkedMortgage = world.device.pdfs.find(
    (other): other is MortgageStatementPdf =>
      other.kind === "mortgage_statement" &&
      other.insuranceRecordId === pdf.recordId,
  );
  if (
    linkedMortgage &&
    linkedMortgage.annualInsuranceCents !== pdf.annualPremiumCents
  ) {
    problems.push(
      `${where}: annualPremiumCents (${pdf.annualPremiumCents}) does not match mortgage ${linkedMortgage.id} annualInsuranceCents (${linkedMortgage.annualInsuranceCents})`,
    );
  }
  if (
    pdf.coverages.length === 0 ||
    pdf.coverages.length > 8 ||
    pdf.coverages.some((item) => !item.label.trim() || !item.limit.trim())
  ) {
    problems.push(
      `${where}: coverages must have 1 to 8 entries with label and limit`,
    );
  }
  return problems;
}

function checkPharmacyPrescription(
  world: World,
  pdf: PharmacyPrescriptionPdf,
): string[] {
  const where = `pdf ${pdf.id}`;
  const attached = checkAttachedRecord(
    world,
    where,
    pdf.id,
    pdf.recordId,
    "medication",
    [
      "medicationName",
      "strength",
      "dosageForm",
      "directions",
      "prescriber",
      "pharmacy",
      "prescriptionNumber",
      "startDate",
    ],
  );
  const { patientName } = attached.fields ?? {};
  const problems = [
    ...checkBase(pdf, pdf.phone, pdf.website, world.asOf),
    ...attached.problems,
    ...checkRecordCharacterName(
      world,
      where,
      "patient",
      pdf.patient,
      patientName,
      "patientName",
    ),
  ];
  if (
    ![
      pdf.pharmacyAddress,
      pdf.quantity,
      pdf.refillsRemaining,
      pdf.ndc,
      pdf.pharmacist,
    ].every((value) => value.trim())
  ) {
    problems.push(`${where}: required pharmacy text field is blank`);
  }
  if (
    pdf.counselingNotes.length === 0 ||
    pdf.counselingNotes.length > 5 ||
    pdf.counselingNotes.some((note) => !note.trim())
  ) {
    problems.push(`${where}: counselingNotes must have 1 to 5 non-empty lines`);
  }
  return problems;
}

function checkLicenseCertificate(
  world: World,
  pdf: LicenseCertificatePdf,
): string[] {
  const where = `pdf ${pdf.id}`;
  const attached = checkAttachedRecord(
    world,
    where,
    pdf.id,
    pdf.recordId,
    "license",
    ["issuer", "licenseType", "licenseNumber", "issueDate", "expirationDate"],
  );
  const { holderName, issueDate, expirationDate } = attached.fields ?? {};
  const problems = [
    ...checkBase(pdf, pdf.phone, pdf.website, world.asOf),
    ...(world.jurisdictions.some((item) => item.id === pdf.jurisdiction)
      ? []
      : [`${where}: unknown jurisdiction ${pdf.jurisdiction}`]),
    ...attached.problems,
    ...checkRecordCharacterName(
      world,
      where,
      "holder",
      pdf.holder,
      holderName,
      "holderName",
    ),
  ];
  const issuedDay = pdf.issuedAt.slice(0, 10);
  if (
    issueDate &&
    expirationDate &&
    isIsoDate(issueDate) &&
    isIsoDate(expirationDate) &&
    (issuedDay < issueDate || issuedDay > expirationDate)
  ) {
    problems.push(
      `${where}: issuedAt ${pdf.issuedAt} falls outside license validity ${issueDate}..${expirationDate}`,
    );
  }
  if (
    ![
      pdf.certificateHeading,
      pdf.categoryLabel,
      pdf.scopeSummary,
      pdf.attestation,
      pdf.officialName,
      pdf.officialTitle,
      pdf.sealTop,
      pdf.sealSubTop,
      pdf.sealSubBottom,
      pdf.officeAddress,
    ].every((value) => value.trim())
  ) {
    problems.push(`${where}: required license certificate text field is blank`);
  }
  return problems;
}

function checkSinglePdf(world: World, pdf: SeededPdf): string[] {
  switch (pdf.kind) {
    case "bank_statement":
      return checkBankStatement(world, pdf);
    case "mortgage_statement":
      return checkMortgageStatement(world, pdf);
    case "legal_filing":
      return checkLegalFiling(world, pdf);
    case "vehicle_registration":
      return checkVehicleRegistration(world, pdf);
    case "vehicle_title":
      return checkVehicleTitle(world, pdf);
    case "insurance_declarations":
      return checkInsuranceDeclarations(world, pdf);
    case "pharmacy_prescription":
      return checkPharmacyPrescription(world, pdf);
    case "license_certificate":
      return checkLicenseCertificate(world, pdf);
  }
}

export function checkPdfs(world: World): string[] {
  const { pdfs } = world.device;
  return [
    ...duplicates(pdfs.map((pdf) => pdf.fileName)).map(
      (name) => `pdf fileName "${name}" is used more than once`,
    ),
    ...pdfs.flatMap((pdf) => checkSinglePdf(world, pdf)),
  ];
}

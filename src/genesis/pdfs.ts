import {
  allFolders,
  allRecords,
  findCharacter,
  findJurisdiction,
  legalName,
  mergedRecordFields,
  signatureText,
} from "../canon/derive";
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
} from "../canon/pdfTypes";
import type { PersonalRecord, World } from "../canon/types";
import type { PdfMetadata } from "../export/pdfSeed";
import {
  type ResolvedBankTransaction,
  renderBankStatement,
} from "../render/pdf/bankStatement";
import type { RenderedPdf } from "../render/pdf/document";
import { formatAddressLines } from "../render/pdf/format";
import { renderInsuranceDeclarations } from "../render/pdf/insuranceDeclarations";
import {
  type FilingParty,
  type FilingWitness,
  renderLegalFiling,
} from "../render/pdf/legalFiling";
import { renderLicenseCertificate } from "../render/pdf/licenseCertificate";
import {
  type ResolvedMortgageActivity,
  renderMortgageStatement,
} from "../render/pdf/mortgageStatement";
import { renderPharmacyPrescription } from "../render/pdf/pharmacyPrescription";
import { renderVehicleRegistration } from "../render/pdf/vehicleRegistration";
import { renderVehicleTitle } from "../render/pdf/vehicleTitle";

export interface BuiltPdf extends PdfMetadata {
  readonly bytes: Uint8Array;
}

function resolveInsurancePolicy(
  world: World,
  recordId: string,
): {
  readonly insurer: string;
  readonly policyNumber: string;
  readonly expirationDate: string;
} {
  for (const folder of allFolders(world.device.tearleads.folders)) {
    const record = (folder.records ?? []).find(
      (item) => item.id === recordId && item.kind === "insurance_policy",
    );
    if (!record) continue;
    const { insurer, policyNumber, expirationDate } =
      mergedRecordFields(record);
    if (!insurer?.trim() || !policyNumber?.trim() || !expirationDate?.trim()) {
      throw new Error(
        `Insurance policy record ${recordId} is missing insurer, policyNumber, or expirationDate`,
      );
    }
    return { insurer, policyNumber, expirationDate };
  }
  throw new Error(`Unknown insurance policy record: ${recordId}`);
}

function resolveBankTransactions(
  spec: BankStatementPdf,
  employerName: string | undefined,
  cardLastFour: string,
): readonly ResolvedBankTransaction[] {
  return spec.transactions.map((tx) => {
    let { description } = tx;
    if (tx.kind === "payroll" && employerName) {
      description = `${employerName} - ${tx.description}`;
    } else if (tx.kind === "card_autopay") {
      description = `${tx.description} (Ending ${cardLastFour})`;
    }
    return {
      date: tx.date,
      description,
      category: tx.category,
      amountCents: tx.amountCents,
    };
  });
}

function renderBank(world: World, spec: BankStatementPdf): RenderedPdf {
  const holder = findCharacter(world, spec.holder);
  const card = holder.documents.creditCard;
  if (!card) {
    throw new Error(`Bank statement holder ${spec.holder} has no bank issuer`);
  }
  const cardLastFour = card.number.slice(-4);
  return renderBankStatement({
    bankName: card.issuer,
    holderName: legalName(holder),
    holderAddress: formatAddressLines(holder.address),
    cardLastFour,
    transactions: resolveBankTransactions(
      spec,
      holder.occupation?.organization,
      cardLastFour,
    ),
    spec,
  });
}

function resolveMortgageActivity(
  spec: MortgageStatementPdf,
  policy: { readonly insurer: string; readonly policyNumber: string },
): readonly ResolvedMortgageActivity[] {
  const monthlyPayment =
    spec.principalDueCents + spec.interestDueCents + spec.escrowDueCents;
  return spec.activity.map((entry): ResolvedMortgageActivity => {
    if (entry.kind === "autopay") {
      return {
        date: entry.date,
        description: "Monthly Payment - AutoPay Received",
        amountCents: monthlyPayment,
      };
    }
    if (entry.kind === "insurance_escrow") {
      return {
        date: entry.date,
        description: `Escrow Disbursement - ${policy.insurer} (${policy.policyNumber})`,
        amountCents: -spec.annualInsuranceCents,
      };
    }
    return {
      date: entry.date,
      description: entry.description,
      amountCents: entry.amountCents,
    };
  });
}

function renderMortgage(world: World, spec: MortgageStatementPdf): RenderedPdf {
  const borrowers = spec.borrowers.map((id) => findCharacter(world, id));
  const primary = borrowers[0];
  if (!primary) {
    throw new Error(`Mortgage statement ${spec.id} has no borrowers`);
  }
  const policy = resolveInsurancePolicy(world, spec.insuranceRecordId);
  return renderMortgageStatement({
    borrowerNames: borrowers.map(legalName).join(" & "),
    propertyAddress: formatAddressLines(primary.address),
    insurerName: policy.insurer,
    policyNumber: policy.policyNumber,
    policyExpirationDate: policy.expirationDate,
    activity: resolveMortgageActivity(spec, policy),
    spec,
  });
}

function renderFiling(world: World, spec: LegalFilingPdf): RenderedPdf {
  const jurisdiction = findJurisdiction(world, spec.jurisdiction);
  const toParty = (id: string): FilingParty => {
    const character = findCharacter(world, id);
    return {
      legalName: legalName(character),
      signatureLabel: signatureText(character),
      birthDate: character.birthDate,
      birthPlace: character.birthPlace,
      addressLines: formatAddressLines(character.address),
    };
  };
  const toWitness = (id: string): FilingWitness => {
    const character = findCharacter(world, id);
    return {
      legalName: legalName(character),
      addressLines: formatAddressLines(character.address),
    };
  };
  return renderLegalFiling({
    stateName: jurisdiction.name,
    spouses: [toParty(spec.spouses[0]), toParty(spec.spouses[1])],
    witnesses: [toWitness(spec.witnesses[0]), toWitness(spec.witnesses[1])],
    spec,
  });
}

function renderRegistration(
  world: World,
  spec: VehicleRegistrationPdf,
): RenderedPdf {
  const jurisdiction = findJurisdiction(world, spec.jurisdiction);
  const vehicle = (world.device.household.vehicles ?? []).find(
    (item) => item.id === spec.vehicleId,
  );
  if (!vehicle) {
    throw new Error(`Unknown vehicle for registration PDF: ${spec.vehicleId}`);
  }
  const owners = spec.owners.map((id) => findCharacter(world, id));
  const primary = owners[0];
  if (!primary) {
    throw new Error(`Vehicle registration ${spec.id} has no owners`);
  }
  return renderVehicleRegistration({
    stateName: jurisdiction.name,
    ownerNames: owners.map(legalName).join(" & "),
    ownerAddress: formatAddressLines(primary.address),
    vehicle,
    spec,
  });
}

function findRecordWithFields(
  world: World,
  recordId: string,
  expectedKind: PersonalRecord["kind"],
): Readonly<Record<string, string>> {
  const record = allRecords(world).find(
    (item) => item.id === recordId && item.kind === expectedKind,
  );
  if (!record) {
    throw new Error(`Unknown ${expectedKind} record: ${recordId}`);
  }
  return "additions" in record ? mergedRecordFields(record) : record.fields;
}

function renderTitle(world: World, spec: VehicleTitlePdf): RenderedPdf {
  const jurisdiction = findJurisdiction(world, spec.jurisdiction);
  const vehicle = (world.device.household.vehicles ?? []).find(
    (item) => item.id === spec.vehicleId,
  );
  if (!vehicle) {
    throw new Error(`Unknown vehicle for title PDF: ${spec.vehicleId}`);
  }
  const owners = spec.owners.map((id) => findCharacter(world, id));
  const primary = owners[0];
  if (!primary) {
    throw new Error(`Vehicle title ${spec.id} has no owners`);
  }
  return renderVehicleTitle({
    stateName: jurisdiction.name,
    ownerNames: owners.map(legalName).join(" & "),
    ownerAddress: formatAddressLines(primary.address),
    vehicle,
    spec,
  });
}

function requireRecordField(
  fields: Readonly<Record<string, string>>,
  key: string,
  recordId: string,
): string {
  const value = fields[key]?.trim();
  if (!value) {
    throw new Error(`Record ${recordId} is missing required field ${key}`);
  }
  return value;
}

function derivedMortgageeFor(
  world: World,
  recordId: string,
): string | undefined {
  const mortgage = world.device.pdfs.find(
    (pdf): pdf is MortgageStatementPdf =>
      pdf.kind === "mortgage_statement" && pdf.insuranceRecordId === recordId,
  );
  if (!mortgage) return undefined;
  return `${mortgage.servicer}, ISAOA/ATIMA - Loan # ${mortgage.loanNumber}, ${mortgage.servicerAddress}`;
}

function renderDeclarations(
  world: World,
  spec: InsuranceDeclarationsPdf,
): RenderedPdf {
  const fields = findRecordWithFields(world, spec.recordId, "insurance_policy");
  const { memberId, groupNumber, rxBin, rxPcn, rxGroup } = fields;
  const req = (key: string) => requireRecordField(fields, key, spec.recordId);
  const mortgagee = derivedMortgageeFor(world, spec.recordId);
  return renderInsuranceDeclarations({
    insurer: req("insurer"),
    policyType: req("policyType"),
    planName: req("planName"),
    policyNumber: req("policyNumber"),
    policyholder: req("policyholder"),
    insured: req("insured"),
    effectiveDate: req("effectiveDate"),
    expirationDate: req("expirationDate"),
    agentName: req("agentName"),
    agentPhone: req("agentPhone"),
    ...(memberId ? { memberId } : {}),
    ...(groupNumber ? { groupNumber } : {}),
    ...(rxBin ? { rxBin } : {}),
    ...(rxPcn ? { rxPcn } : {}),
    ...(rxGroup ? { rxGroup } : {}),
    ...(mortgagee ? { mortgagee } : {}),
    spec,
  });
}

function renderPrescription(
  world: World,
  spec: PharmacyPrescriptionPdf,
): RenderedPdf {
  const fields = findRecordWithFields(world, spec.recordId, "medication");
  const { patientName, endDate } = fields;
  const req = (key: string) => requireRecordField(fields, key, spec.recordId);
  const patient = findCharacter(world, spec.patient);
  return renderPharmacyPrescription({
    medicationName: req("medicationName"),
    strength: req("strength"),
    dosageForm: req("dosageForm"),
    directions: req("directions"),
    patientName: patientName?.trim() || legalName(patient),
    patientBirthDate: patient.birthDate,
    patientAddress: formatAddressLines(patient.address),
    prescriber: req("prescriber"),
    pharmacy: req("pharmacy"),
    prescriptionNumber: req("prescriptionNumber"),
    startDate: req("startDate"),
    ...(endDate ? { endDate } : {}),
    spec,
  });
}

function renderLicenseCert(
  world: World,
  spec: LicenseCertificatePdf,
): RenderedPdf {
  const jurisdiction = findJurisdiction(world, spec.jurisdiction);
  const fields = findRecordWithFields(world, spec.recordId, "license");
  const { holderName, privileges, customerId } = fields;
  const req = (key: string) => requireRecordField(fields, key, spec.recordId);
  const holder = findCharacter(world, spec.holder);
  return renderLicenseCertificate({
    stateName: jurisdiction.name,
    holderName: holderName?.trim() || legalName(holder),
    holderAddress: formatAddressLines(holder.address),
    issuer: req("issuer"),
    licenseType: req("licenseType"),
    licenseNumber: req("licenseNumber"),
    issueDate: req("issueDate"),
    expirationDate: req("expirationDate"),
    ...(privileges ? { privileges } : {}),
    ...(customerId ? { customerId } : {}),
    spec,
  });
}

export function renderPdfFromWorld(world: World, spec: SeededPdf): RenderedPdf {
  switch (spec.kind) {
    case "bank_statement":
      return renderBank(world, spec);
    case "mortgage_statement":
      return renderMortgage(world, spec);
    case "legal_filing":
      return renderFiling(world, spec);
    case "vehicle_registration":
      return renderRegistration(world, spec);
    case "vehicle_title":
      return renderTitle(world, spec);
    case "insurance_declarations":
      return renderDeclarations(world, spec);
    case "pharmacy_prescription":
      return renderPrescription(world, spec);
    case "license_certificate":
      return renderLicenseCert(world, spec);
  }
}

export function renderAllPdfs(world: World): Map<string, BuiltPdf> {
  const result = new Map<string, BuiltPdf>();
  for (const spec of world.device.pdfs) {
    const rendered = renderPdfFromWorld(world, spec);
    result.set(spec.id, {
      bytes: rendered.bytes,
      byteLength: rendered.bytes.length,
      pageCount: rendered.pageCount,
    });
  }
  return result;
}

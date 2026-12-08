import {
  allFolders,
  findCharacter,
  findJurisdiction,
  legalName,
  mergedRecordFields,
  signatureText,
} from "../canon/derive";
import type {
  BankStatementPdf,
  LegalFilingPdf,
  MortgageStatementPdf,
  SeededPdf,
  VehicleRegistrationPdf,
} from "../canon/pdfTypes";
import type { World } from "../canon/types";
import type { PdfMetadata } from "../export/pdfSeed";
import {
  type ResolvedBankTransaction,
  renderBankStatement,
} from "../render/pdf/bankStatement";
import type { RenderedPdf } from "../render/pdf/document";
import { formatAddressLines } from "../render/pdf/format";
import {
  type FilingParty,
  type FilingWitness,
  renderLegalFiling,
} from "../render/pdf/legalFiling";
import {
  type ResolvedMortgageActivity,
  renderMortgageStatement,
} from "../render/pdf/mortgageStatement";
import { renderVehicleRegistration } from "../render/pdf/vehicleRegistration";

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

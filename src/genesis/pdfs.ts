import { findCharacter, findJurisdiction, legalName } from "../canon/derive";
import type {
  BankStatementPdf,
  LegalFilingPdf,
  MortgageStatementPdf,
  SeededPdf,
} from "../canon/pdfTypes";
import type { World } from "../canon/types";
import type { PdfMetadata } from "../export/pdfSeed";
import { renderBankStatement } from "../render/pdf/bankStatement";
import type { RenderedPdf } from "../render/pdf/document";
import { formatAddressLines } from "../render/pdf/format";
import {
  type FilingParty,
  type FilingWitness,
  renderLegalFiling,
} from "../render/pdf/legalFiling";
import { renderMortgageStatement } from "../render/pdf/mortgageStatement";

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
  for (const folder of world.device.tearleads.folders) {
    const record = (folder.records ?? []).find(
      (item) => item.id === recordId && item.kind === "insurance_policy",
    );
    if (!record) continue;
    const fields: Record<string, string> = Object.assign(
      { ...record.fields },
      ...record.additions.map((addition) => addition.fields ?? {}),
    );
    const { insurer, policyNumber, expirationDate } = fields;
    if (!insurer?.trim() || !policyNumber?.trim() || !expirationDate?.trim()) {
      throw new Error(
        `Insurance policy record ${recordId} is missing insurer, policyNumber, or expirationDate`,
      );
    }
    return { insurer, policyNumber, expirationDate };
  }
  throw new Error(`Unknown insurance policy record: ${recordId}`);
}

function renderBank(world: World, spec: BankStatementPdf): RenderedPdf {
  const holder = findCharacter(world, spec.holder);
  const card = holder.documents.creditCard;
  if (!card) {
    throw new Error(`Bank statement holder ${spec.holder} has no bank issuer`);
  }
  return renderBankStatement({
    bankName: card.issuer,
    holderName: legalName(holder),
    holderAddress: formatAddressLines(holder.address),
    ...(holder.occupation?.organization
      ? { employerName: holder.occupation.organization }
      : {}),
    cardLastFour: card.number.slice(-4),
    spec,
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
    spec,
  });
}

function renderFiling(world: World, spec: LegalFilingPdf): RenderedPdf {
  const jurisdiction = findJurisdiction(world, spec.jurisdiction);
  const toParty = (id: string): FilingParty => {
    const character = findCharacter(world, id);
    return {
      characterId: character.id,
      legalName: legalName(character),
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

export function renderPdfFromWorld(world: World, spec: SeededPdf): RenderedPdf {
  switch (spec.kind) {
    case "bank_statement":
      return renderBank(world, spec);
    case "mortgage_statement":
      return renderMortgage(world, spec);
    case "legal_filing":
      return renderFiling(world, spec);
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

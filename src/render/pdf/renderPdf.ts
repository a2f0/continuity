import { findCharacter, findJurisdiction, legalName } from "../../canon/derive";
import type {
  BankStatementPdf,
  LegalFilingPdf,
  MortgageStatementPdf,
  SeededPdf,
} from "../../canon/pdfTypes";
import type { World } from "../../canon/types";
import { renderBankStatement } from "./bankStatement";
import type { RenderedPdf } from "./document";
import { formatAddressLines } from "./format";
import {
  type FilingParty,
  type FilingWitness,
  renderLegalFiling,
} from "./legalFiling";
import { renderMortgageStatement } from "./mortgageStatement";

function resolveInsurancePolicy(
  world: World,
  recordId: string,
): { readonly insurer: string; readonly policyNumber: string } {
  for (const folder of world.device.tearleads.folders) {
    const record = (folder.records ?? []).find((item) => item.id === recordId);
    if (!record) continue;
    const fields = Object.assign(
      { ...record.fields },
      ...record.additions.map((addition) => addition.fields ?? {}),
    );
    return {
      insurer: fields.insurer ?? "",
      policyNumber: fields.policyNumber ?? "",
    };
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
    spec,
  });
}

function renderFiling(world: World, spec: LegalFilingPdf): RenderedPdf {
  const jurisdiction = findJurisdiction(world, spec.jurisdiction);
  const toParty = (id: string): FilingParty => {
    const character = findCharacter(world, id);
    return {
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

export function renderSeededPdf(world: World, spec: SeededPdf): RenderedPdf {
  switch (spec.kind) {
    case "bank_statement":
      return renderBank(world, spec);
    case "mortgage_statement":
      return renderMortgage(world, spec);
    case "legal_filing":
      return renderFiling(world, spec);
  }
}

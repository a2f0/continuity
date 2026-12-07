import { isIsoDate } from "../dates";
import type {
  BankStatementPdf,
  LegalFilingPdf,
  MortgageStatementPdf,
  SeededPdf,
} from "../pdfTypes";
import type { World } from "../types";
import { isOffsetTimestamp } from "./household";
import { duplicates } from "./identifiers";

const PHONE_PATTERN = /^\(\d{3}\) 555-01\d{2}$/;
const RESERVED_DOMAIN =
  /^(?:(?:[a-z0-9-]+\.)+(?:example|test)|(?:[a-z0-9-]+\.)*example\.(?:com|net|org))$/;
const RATE_PATTERN = /^\d+(?:\.\d{1,3})?$/;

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

function checkBankStatement(world: World, pdf: BankStatementPdf): string[] {
  const problems = checkBase(pdf, pdf.phone, pdf.website, world.asOf);
  const where = `pdf ${pdf.id}`;
  const holder = world.characters.find((person) => person.id === pdf.holder);
  if (!holder) {
    problems.push(`${where}: unknown account holder ${pdf.holder}`);
  } else if (!holder.documents.creditCard) {
    problems.push(`${where}: holder ${pdf.holder} has no bank card issuer`);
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
  if (pdf.transactions.length === 0) {
    problems.push(`${where}: bank statement needs at least one transaction`);
  }
  let previousDate = "";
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
    previousDate = tx.date;
  }
  return problems;
}

function checkMortgageStatement(
  world: World,
  pdf: MortgageStatementPdf,
): string[] {
  const problems = checkBase(pdf, pdf.phone, pdf.website, world.asOf);
  const where = `pdf ${pdf.id}`;
  if (
    pdf.borrowers.length === 0 ||
    new Set(pdf.borrowers).size !== pdf.borrowers.length ||
    pdf.borrowers.some(
      (id) => !world.characters.some((person) => person.id === id),
    )
  ) {
    problems.push(`${where}: invalid borrowers list`);
  }
  const hasInsurance = world.device.tearleads.folders.some((folder) =>
    (folder.records ?? []).some(
      (record) =>
        record.id === pdf.insuranceRecordId &&
        record.kind === "insurance_policy",
    ),
  );
  if (!hasInsurance) {
    problems.push(
      `${where}: unknown insurance policy record ${pdf.insuranceRecordId}`,
    );
  }
  if (!RATE_PATTERN.test(pdf.interestRatePercent)) {
    problems.push(`${where}: invalid interestRatePercent`);
  }
  if (
    !isIsoDate(pdf.statementDate) ||
    pdf.statementDate > world.asOf ||
    !isIsoDate(pdf.paymentDueDate) ||
    pdf.paymentDueDate < pdf.statementDate ||
    !isIsoDate(pdf.maturityDate) ||
    pdf.maturityDate <= pdf.paymentDueDate
  ) {
    problems.push(`${where}: mortgage statement dates are out of range`);
  }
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
  if (pdf.activity.length === 0) {
    problems.push(`${where}: mortgage statement needs activity entries`);
  }
  for (const entry of pdf.activity) {
    if (
      !isIsoDate(entry.date) ||
      entry.date > pdf.statementDate ||
      !entry.description.trim() ||
      !Number.isSafeInteger(entry.amountCents) ||
      entry.amountCents === 0
    ) {
      problems.push(`${where}: invalid activity entry on ${entry.date}`);
    }
  }
  return problems;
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
  if (
    w1 === w2 ||
    pdf.witnesses.some(
      (id) =>
        partyIds.has(id) ||
        !world.characters.some((person) => person.id === id),
    )
  ) {
    problems.push(`${where}: witnesses must be distinct non-party characters`);
  }
  if (
    !isIsoDate(pdf.ceremonyDate) ||
    !isIsoDate(pdf.filedDate) ||
    pdf.ceremonyDate > pdf.filedDate ||
    pdf.filedDate > world.asOf
  ) {
    problems.push(`${where}: filing dates are out of range`);
  }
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

function checkSinglePdf(world: World, pdf: SeededPdf): string[] {
  switch (pdf.kind) {
    case "bank_statement":
      return checkBankStatement(world, pdf);
    case "mortgage_statement":
      return checkMortgageStatement(world, pdf);
    case "legal_filing":
      return checkLegalFiling(world, pdf);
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

// Canonical source facts for PDF documents seeded into tearleads. Derived
// values (running balances, deposit/withdrawal sums, monthly payment total,
// YTD total, recurring autopay/escrow entries, and calendar dates from
// `issuedAt`) are computed during rendering so figures cannot drift.

type PdfIsoDate = string;

interface SeededPdfBase {
  /** Stable kebab-case ID; attachment is `<id>.pdf` in `genesis/tearleads/`. */
  readonly id: string;
  /** File name shown in tearleads (must end in `.pdf`). */
  readonly fileName: string;
  /** Wall-clock issue timestamp with explicit UTC offset (`sourceLastModified`). */
  readonly issuedAt: string;
}

export interface BankStatementTransaction {
  readonly date: PdfIsoDate;
  readonly description: string;
  readonly category: string;
  /** Optional typed link to canon employer or credit card facts. */
  readonly kind?: "payroll" | "card_autopay";
  /** Signed integer cents: positive for deposits/credits, negative for debits. */
  readonly amountCents: number;
}

export interface BankStatementPdf extends SeededPdfBase {
  readonly kind: "bank_statement";
  /** Canon character ID of the account holder (supplies name, address, bank). */
  readonly holder: string;
  readonly accountType: string;
  /** Fictional masked or non-real account identifier (starts with 0000). */
  readonly accountNumber: string;
  /** Fictional non-real routing number (starts with 0000). */
  readonly routingNumber: string;
  readonly statementNumber: string;
  readonly periodStart: PdfIsoDate;
  readonly periodEnd: PdfIsoDate;
  readonly branchAddress: string;
  readonly depositInsurer: string;
  readonly phone: string;
  /** Reserved RFC 2606 domain, e.g. `aldergrovebank.example`. */
  readonly website: string;
  readonly openingBalanceCents: number;
  readonly transactions: readonly BankStatementTransaction[];
}

export type MortgageActivityEntry =
  | {
      readonly kind: "autopay";
      readonly date: PdfIsoDate;
    }
  | {
      readonly kind: "insurance_escrow";
      readonly date: PdfIsoDate;
    }
  | {
      readonly kind: "tax_escrow";
      readonly date: PdfIsoDate;
      readonly description: string;
      /** Negative integer cents disbursed for property tax. */
      readonly amountCents: number;
    };

export interface MortgageStatementPdf extends SeededPdfBase {
  readonly kind: "mortgage_statement";
  /** Canon character IDs of the borrowers (all must share the property address). */
  readonly borrowers: readonly string[];
  /** Shared insurance policy record ID in canon; supplies insurer, policy #, expiry. */
  readonly insuranceRecordId: string;
  readonly servicer: string;
  readonly servicerAddress: string;
  readonly taxAuthority: string;
  readonly phone: string;
  /** Reserved RFC 2606 domain, e.g. `cascadiahomelending.example`. */
  readonly website: string;
  readonly loanNumber: string;
  readonly loanType: string;
  readonly interestRatePercent: string;
  readonly maturityDate: PdfIsoDate;
  readonly paymentDueDate: PdfIsoDate;
  readonly principalBalanceCents: number;
  readonly escrowBalanceCents: number;
  readonly principalDueCents: number;
  readonly interestDueCents: number;
  readonly escrowDueCents: number;
  readonly annualInsuranceCents: number;
  readonly annualPropertyTaxCents: number;
  readonly ytdPrincipalCents: number;
  readonly ytdInterestCents: number;
  readonly ytdEscrowCents: number;
  readonly activity: readonly MortgageActivityEntry[];
}

export interface LegalFilingPdf extends SeededPdfBase {
  readonly kind: "legal_filing";
  /** Canon jurisdiction ID (e.g. "cascadia"). */
  readonly jurisdiction: string;
  readonly county: string;
  readonly office: string;
  readonly officeAddress: string;
  readonly phone: string;
  /** Reserved RFC 2606 domain, e.g. `clerk.portalder.cascadia.example`. */
  readonly website: string;
  readonly instrumentNumber: string;
  readonly bookVolume: string;
  readonly docketNumber: string;
  /** Exactly two canon character IDs who are reciprocal spouses. */
  readonly spouses: readonly [string, string];
  /** Canon character IDs of the ceremony witnesses. */
  readonly witnesses: readonly [string, string];
  readonly ceremonyDate: PdfIsoDate;
  readonly ceremonyLocation: string;
  readonly officiant: string;
  readonly clerkName: string;
  readonly statuteReference: string;
}

export interface VehicleRegistrationPdf extends SeededPdfBase {
  readonly kind: "vehicle_registration";
  /** Canon jurisdiction ID (e.g. "cascadia"). */
  readonly jurisdiction: string;
  /** Canon vehicle ID in `device.household.vehicles`. */
  readonly vehicleId: string;
  /** Canon character IDs of registered owners (sharing one address). */
  readonly owners: readonly string[];
  readonly registrationNumber: string;
  readonly bodyStyle: string;
  readonly color: string;
  readonly plateClass: string;
  readonly office: string;
  readonly officeAddress: string;
  readonly phone: string;
  /** Reserved RFC 2606 domain, e.g. `dmv.cascadia.example`. */
  readonly website: string;
}

export type SeededPdf =
  | BankStatementPdf
  | MortgageStatementPdf
  | LegalFilingPdf
  | VehicleRegistrationPdf;

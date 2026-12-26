export interface FamilyPhoto {
  readonly id: string;
  readonly fileName: string;
  readonly characters: readonly string[];
  readonly capturedAt: string;
}

export interface Equipment {
  readonly id: string;
  readonly kind: "tool" | "appliance";
  readonly equipmentType: string;
  readonly make: string;
  readonly model: string;
  readonly serialNumber: string;
  /** Optional warranty length in years from `receipt.purchasedAt`. */
  readonly warrantyYears?: number;
  readonly photos: readonly string[];
  readonly receipt?: {
    readonly image: string;
    readonly merchant: string;
    readonly purchasedAt: string;
    readonly number: string;
    readonly subtotalCents: number;
    readonly taxCents: number;
  };
}

export interface VehicleServiceEntry {
  readonly serviceDate: string;
  readonly odometer: string;
  readonly odometerUnit: "mi" | "km";
  readonly work: string;
  readonly provider: string;
  readonly cost: string;
  readonly currency: string;
}

export interface Vehicle {
  readonly id: string;
  readonly year: string;
  readonly make: string;
  readonly model: string;
  readonly vin: string;
  readonly licensePlate: string;
  readonly registrationRegion: string;
  readonly expirationDate: string;
  readonly purchaseDate: string;
  readonly purchasePrice: string;
  readonly purchaseCurrency: string;
  readonly seller: string;
  /** Household photo IDs under `assets/household/<id>.jpg`; first is avatar. */
  readonly photos: readonly string[];
  /** Optional rendered PDF ID attached to the `title` slot. */
  readonly titlePdf?: string;
  /** Optional rendered PDF ID attached to the `registration` slot. */
  readonly registrationPdf?: string;
  readonly serviceLog: readonly VehicleServiceEntry[];
  readonly favorite?: true;
}

export interface Household {
  readonly photos: readonly FamilyPhoto[];
  readonly equipment: readonly Equipment[];
  readonly vehicles?: readonly Vehicle[];
  readonly weight: readonly {
    readonly measuredAt: string;
    readonly weight: string;
    readonly unit: "kg" | "lb";
    readonly notes: string;
  }[];
  readonly bloodPressure: readonly {
    readonly measuredAt: string;
    readonly systolic: string;
    readonly diastolic: string;
    readonly pulse: string;
    readonly notes: string;
  }[];
}

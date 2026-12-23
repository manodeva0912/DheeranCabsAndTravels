/** Rates supplied by Dheeran Cab & Travels. Keep pricing in one place. */
export const carTypeIds = ["5-seater", "7-seater"] as const;

export type CarTypeId = (typeof carTypeIds)[number];

export const carTypes = [
  { id: "5-seater", label: "5 seater", seats: 5, ratePerKm: 13 },
  { id: "7-seater", label: "7 seater", seats: 7, ratePerKm: 25 },
] as const satisfies ReadonlyArray<{
  id: CarTypeId;
  label: string;
  seats: number;
  ratePerKm: number;
}>;

export const waitingRatePerHour = 75;

export function getCarType(id: string) {
  return carTypes.find((carType) => carType.id === id);
}

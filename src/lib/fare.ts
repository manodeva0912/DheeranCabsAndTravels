import { getCarType, waitingRatePerHour, type CarTypeId } from "@/config/pricing";

export type FareEstimate = {
  distanceKm: number;
  carTypeId: CarTypeId;
  ratePerKm: number;
  distanceFare: number;
  waitingHours: number;
  waitingRatePerHour: number;
  waitingFare: number;
  total: number;
};

function roundMoney(amount: number): number {
  // Correct the sub-paise binary representation error at decimal half steps.
  return Math.round((amount + Number.EPSILON * Math.max(1, Math.abs(amount))) * 100) / 100;
}

/**
 * Uses the quoted journey distance as supplied, including the trip-type multiplier.
 * This helper never rounds kilometres, doubles a route, or invents a distance.
 * Invalid or unavailable values return null so the customer can request a quote.
 */
export function getFareEstimate(
  distanceKm: number,
  carTypeId: string,
  waitingHours = 0,
): FareEstimate | null {
  const carType = getCarType(carTypeId);
  if (
    !carType ||
    !Number.isFinite(distanceKm) ||
    distanceKm <= 0 ||
    !Number.isFinite(waitingHours) ||
    waitingHours < 0 ||
    waitingHours > 72
  ) return null;

  const distanceFare = roundMoney(distanceKm * carType.ratePerKm);
  const waitingFare = roundMoney(waitingHours * waitingRatePerHour);
  const total = roundMoney(distanceFare + waitingFare);
  if (![distanceFare, waitingFare, total].every(Number.isFinite)) return null;

  return {
    distanceKm,
    carTypeId: carType.id,
    ratePerKm: carType.ratePerKm,
    distanceFare,
    waitingHours,
    waitingRatePerHour,
    waitingFare,
    total,
  };
}

/** Reject stale, incomplete or inconsistent estimate objects at the handoff. */
export function isFareEstimate(value: unknown): value is FareEstimate {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<FareEstimate>;
  if (
    typeof candidate.distanceKm !== "number" ||
    typeof candidate.carTypeId !== "string" ||
    typeof candidate.waitingHours !== "number"
  ) return false;
  const expected = getFareEstimate(candidate.distanceKm, candidate.carTypeId, candidate.waitingHours);
  if (!expected) return false;
  return (Object.keys(expected) as Array<keyof FareEstimate>)
    .every((key) => candidate[key] === expected[key]);
}

export function formatINR(amount: number): string {
  if (!Number.isFinite(amount)) throw new RangeError("A finite currency amount is required.");
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

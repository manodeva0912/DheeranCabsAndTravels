import { describe, expect, it } from "vitest";
import { carTypes, waitingRatePerHour } from "@/config/pricing";
import { formatINR, getFareEstimate, isFareEstimate } from "@/lib/fare";

describe("the business's supplied fare rates", () => {
  it("configures only the supplied car categories and waiting rate", () => {
    expect(carTypes).toEqual([
      { id: "5-seater", label: "5 seater", seats: 5, ratePerKm: 13 },
      { id: "7-seater", label: "7 seater", seats: 7, ratePerKm: 25 },
    ]);
    expect(waitingRatePerHour).toBe(75);
  });

  it.each([
    ["5-seater", 1300],
    ["7-seater", 2500],
  ])("calculates a 100 km journey in the %s", (carType, expected) => {
    const fare = getFareEstimate(100, carType);
    expect(fare?.distanceFare).toBe(expected);
    expect(fare?.waitingFare).toBe(0);
    expect(fare?.total).toBe(expected);
  });

  it("adds two waiting hours at ₹75/hour", () => {
    const fare = getFareEstimate(100, "5-seater", 2);
    expect(fare?.waitingRatePerHour).toBe(75);
    expect(fare?.waitingFare).toBe(150);
    expect(fare?.total).toBe(1450);
  });

  it("uses fractional waiting hours without rounding up to an hour", () => {
    const fare = getFareEstimate(100, "7-seater", 0.25);
    expect(fare?.waitingHours).toBe(0.25);
    expect(fare?.waitingFare).toBe(18.75);
    expect(fare?.total).toBe(2518.75);
  });

  it("bills the exact routed distance before rounding currency", () => {
    const fare = getFareEstimate(100.125, "5-seater", 0.5);
    expect(fare?.distanceKm).toBe(100.125);
    expect(fare?.distanceFare).toBe(1301.63);
    expect(fare?.waitingFare).toBe(37.5);
    expect(fare?.total).toBe(1339.13);
  });

  it("does not double an already-routed round trip", () => {
    expect(getFareEstimate(200, "5-seater")?.total).toBe(2600);
  });

  it("rounds each monetary component and total to paise", () => {
    const fare = getFareEstimate(1.005 / 13, "5-seater", 1.005 / 75);
    expect(fare?.distanceFare).toBe(1.01);
    expect(fare?.waitingFare).toBe(1.01);
    expect(fare?.total).toBe(2.02);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.MAX_VALUE])(
    "rejects an unavailable or unusable distance: %s",
    (distance) => expect(getFareEstimate(distance, "5-seater")).toBeNull(),
  );

  it.each([-0.1, 72.001, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid waiting hours: %s",
    (hours) => expect(getFareEstimate(100, "5-seater", hours)).toBeNull(),
  );

  it("accepts the configured upper bound of waiting hours", () => {
    expect(getFareEstimate(100, "5-seater", 72)?.waitingFare).toBe(5400);
  });

  it("rejects an unknown car type rather than selecting a rate", () => {
    expect(getFareEstimate(100, "unlisted-car")).toBeNull();
  });

  it("recognizes a complete estimate and rejects a tampered one", () => {
    const fare = getFareEstimate(100, "7-seater", 2)!;
    expect(isFareEstimate(fare)).toBe(true);
    expect(isFareEstimate({ ...fare, total: 1 })).toBe(false);
    expect(isFareEstimate({ ...fare, ratePerKm: 13 })).toBe(false);
    expect(isFareEstimate({ ...fare, waitingRatePerHour: 100 })).toBe(false);
    expect(isFareEstimate({ distanceKm: 100, carTypeId: "7-seater" })).toBe(false);
    expect(isFareEstimate(null)).toBe(false);
  });

  it("formats INR with Indian grouping and up to two decimals", () => {
    expect(formatINR(1300)).toBe("₹1,300");
    expect(formatINR(123456.75)).toBe("₹1,23,456.75");
    expect(() => formatINR(Number.NaN)).toThrow(RangeError);
  });
});

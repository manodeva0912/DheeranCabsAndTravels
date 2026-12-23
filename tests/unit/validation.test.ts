import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { destinations, services, tripTypes } from "@/config/business";
import {
  bookingSchema,
  contactSchema,
  getIndiaDate,
  normalizeIndianMobile,
  type BookingValues,
} from "@/lib/validation";

const futureBooking: BookingValues = {
  name: "Karthik",
  mobile: "96293 72947",
  pickup: "Erode railway station",
  drop: "Ooty town",
  date: "2026-12-18",
  time: "08:30",
  tripType: "Round Trip",
  serviceName: "Outstation Trips",
  carType: "5-seater",
  waitingHours: "0",
  passengers: "4",
  requirements: "Please call before pickup.",
};

describe("Indian mobile normalization", () => {
  it.each([
    "9629372947",
    "96293 72947",
    "+91 96293 72947",
    "91-96293-72947",
    "09629372947",
    "(+91) 96293-72947",
  ])("normalizes a supported Indian mobile format: %s", (input) => {
    expect(normalizeIndianMobile(input)).toBe("+919629372947");
  });

  it.each([
    "",
    "12345",
    "5629372947",
    "+44 9629372947",
    "9629372947ext1",
    "9+629372947",
    "++919629372947",
  ])("rejects an invalid or unsupported mobile: %s", (input) => {
    expect(normalizeIndianMobile(input)).toBeNull();
  });
});

describe("pickup dates and enquiry validation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // 00:05 on 18 December in Erode; still 17 December in UTC.
    vi.setSystemTime(new Date("2026-12-17T18:35:00Z"));
  });

  afterEach(() => vi.useRealTimers());

  it("uses the Indian calendar day around UTC midnight boundaries", () => {
    expect(getIndiaDate(new Date("2026-12-17T18:29:59Z"))).toBe("2026-12-17");
    expect(getIndiaDate(new Date("2026-12-17T18:30:00Z"))).toBe("2026-12-18");
    expect(getIndiaDate()).toBe("2026-12-18");
  });

  it("accepts a complete, future pickup with trimmed customer text", () => {
    const parsed = bookingSchema.parse({
      ...futureBooking,
      name: "  Karthik  ",
    });
    expect(parsed.name).toBe("Karthik");
    expect(parsed.tripType).toBe("Round Trip");
  });

  it("rejects a date that has already passed in India", () => {
    const result = bookingSchema.safeParse({
      ...futureBooking,
      date: "2026-12-17",
      time: "23:59",
    });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(
        result.error.issues.some((issue) => issue.path[0] === "date"),
      ).toBe(true);
  });

  it("rejects an earlier time on the current Indian day", () => {
    const result = bookingSchema.safeParse({ ...futureBooking, time: "00:04" });
    expect(result.success).toBe(false);
    if (!result.success)
      expect(
        result.error.issues.some((issue) => issue.path[0] === "time"),
      ).toBe(true);
  });

  it("accepts a later time on the current Indian day", () => {
    expect(
      bookingSchema.safeParse({ ...futureBooking, time: "00:06" }).success,
    ).toBe(true);
  });

  it.each(["2027-02-29", "2026-13-01", "2026-12-32", "18/12/2026"])(
    "rejects an invalid calendar date: %s",
    (date) => {
      expect(bookingSchema.safeParse({ ...futureBooking, date }).success).toBe(
        false,
      );
    },
  );

  it.each(["24:00", "12:60", "9:30", ""])(
    "rejects an invalid pickup time: %s",
    (time) => {
      expect(bookingSchema.safeParse({ ...futureBooking, time }).success).toBe(
        false,
      );
    },
  );

  it.each(["0", "51", "-1", "1.5", "four"])(
    "rejects an invalid passenger count: %s",
    (passengers) => {
      expect(
        bookingSchema.safeParse({ ...futureBooking, passengers }).success,
      ).toBe(false);
    },
  );

  it("limits the passenger count to the selected car category", () => {
    expect(
      bookingSchema.safeParse({ ...futureBooking, passengers: "50" }).success,
    ).toBe(false);
    expect(bookingSchema.safeParse({ ...futureBooking, passengers: "5" }).success).toBe(true);
    expect(bookingSchema.safeParse({ ...futureBooking, passengers: "6" }).success).toBe(false);
    expect(bookingSchema.safeParse({ ...futureBooking, carType: "7-seater", passengers: "7" }).success).toBe(true);
    expect(bookingSchema.safeParse({ ...futureBooking, carType: "7-seater", passengers: "8" }).success).toBe(false);
  });

  it("keeps older enquiries valid with the default car and no waiting", () => {
    const olderEnquiry: Partial<BookingValues> = { ...futureBooking };
    delete olderEnquiry.carType;
    delete olderEnquiry.waitingHours;
    delete olderEnquiry.serviceName;
    const parsed = bookingSchema.parse(olderEnquiry);
    expect(parsed.carType).toBe("5-seater");
    expect(parsed.waitingHours).toBe("0");
    expect(parsed.serviceName).toBe("");
  });

  it("offers exactly one-way and round-trip choices while preserving service purposes", () => {
    expect(tripTypes).toEqual(["One Way", "Round Trip"]);
    for (const tripType of tripTypes) {
      const parsed = bookingSchema.parse({ ...futureBooking, tripType, serviceName: " Temple Visits " });
      expect(parsed.tripType).toBe(tripType);
      expect(parsed.serviceName).toBe("Temple Visits");
    }
    expect(services.map((service) => service.id)).toEqual(["local", "outstation", "corporate", "temple", "marriage", "tour", "holiday"]);
    expect(services.every((service) => service.tripType === "One Way")).toBe(true);
    expect(destinations.filter((place) => place.category === "temples").map((place) => place.name)).toEqual(["Palani", "Rameswaram"]);
    expect(destinations.filter((place) => place.category === "hills").map((place) => place.name)).toEqual(["Ooty", "Kodaikanal", "Valparai", "Yercaud"]);
    expect(destinations.every((place) => place.tripType === "One Way")).toBe(true);
  });

  it.each(["Local", "Outstation One Way", "Outstation Round Trip", "Corporate", "Temple Visit", "Marriage", "Tour Package", "Holiday"])(
    "keeps the old service label out of trip-type choices: %s", (tripType) => {
      expect(bookingSchema.safeParse({ ...futureBooking, tripType }).success).toBe(false);
    },
  );

  it("bounds optional service metadata without requiring a service selection", () => {
    expect(bookingSchema.safeParse({ ...futureBooking, serviceName: "x".repeat(81) }).success).toBe(false);
    expect(bookingSchema.parse({ ...futureBooking, serviceName: "x".repeat(80) }).serviceName).toHaveLength(80);
    expect(bookingSchema.parse({ ...futureBooking, serviceName: undefined }).serviceName).toBe("");
  });

  it.each(["0", ".25", "0.333333", "1.5", "72"])("accepts valid decimal waiting hours: %s", (waitingHours) => {
    expect(bookingSchema.safeParse({ ...futureBooking, waitingHours }).success).toBe(true);
  });

  it.each(["", "-1", "72.01", "NaN", "Infinity", "1e2", "1.2.3"])("rejects invalid waiting hours: %s", (waitingHours) => {
    expect(bookingSchema.safeParse({ ...futureBooking, waitingHours }).success).toBe(false);
  });

  it("rejects unknown car categories", () => {
    expect(bookingSchema.safeParse({ ...futureBooking, carType: "unlisted-car" }).success).toBe(false);
  });

  it("rejects unknown trip types and oversized messages", () => {
    expect(
      bookingSchema.safeParse({
        ...futureBooking,
        tripType: "Unlisted service",
      }).success,
    ).toBe(false);
    expect(
      bookingSchema.safeParse({
        ...futureBooking,
        requirements: "x".repeat(1001),
      }).success,
    ).toBe(false);
  });

  it("requires customer details and locations", () => {
    expect(
      bookingSchema.safeParse({
        ...futureBooking,
        name: " ",
        mobile: "",
        pickup: "",
        drop: "",
      }).success,
    ).toBe(false);
  });

  it("validates contact enquiries independently of ride details", () => {
    expect(
      contactSchema.safeParse({
        name: "Meena",
        mobile: "+91 78458 69115",
        message: "Please help me plan a temple visit.",
      }).success,
    ).toBe(true);
    expect(
      contactSchema.safeParse({
        name: "Meena",
        mobile: "7845869115",
        message: "Hi",
      }).success,
    ).toBe(false);
  });
});

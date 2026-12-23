import { afterEach, describe, expect, it, vi } from "vitest";
import { business } from "@/config/business";
import {
  formatBookingEnquiry,
  formatContactEnquiry,
  getWhatsAppLink,
  openWhatsAppEnquiry,
} from "@/lib/enquiry";
import type { BookingValues } from "@/lib/validation";
import { getFareEstimate } from "@/lib/fare";

const booking: BookingValues = {
  name: "  Meena  ",
  mobile: "78458 69115",
  pickup: "Erode railway station",
  drop: "Ooty & Coonoor",
  date: "2027-01-01",
  time: "07:15",
  tripType: "One Way",
  serviceName: "Tour Packages",
  carType: "5-seater",
  waitingHours: "0",
  passengers: "3",
  requirements: "தமிழில் பேசவும். One child + two adults.",
};

describe("WhatsApp enquiry handoff", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("encodes Unicode, line breaks and query characters losslessly", () => {
    const message =
      "தமிழ் enquiry\nPickup: Erode & Ooty?\n2 adults + 1 child #trip";
    const url = new URL(getWhatsAppLink(message));
    expect(url.origin).toBe("https://wa.me");
    expect(url.pathname).toBe(`/${business.whatsappNumber}`);
    expect(url.searchParams.get("text")).toBe(message);
    expect([...url.searchParams.keys()]).toEqual(["text"]);
  });

  it("includes every booking detail, a normalized number, date and IST time", () => {
    const text = formatBookingEnquiry(booking);
    for (const detail of [
      business.name,
      "Meena",
      "+917845869115",
      "Erode railway station",
      "Ooty & Coonoor",
      "1 January 2027",
      "07:15 IST",
      "Trip type: One Way",
      "Service: Tour Packages",
      "Passengers: 3",
      "Car type: 5 seater",
      "Distance rate: ₹13/km",
      "Waiting hours: 0",
      "Waiting rate: ₹75/hour",
      booking.requirements,
    ])
      expect(text).toContain(detail);
    expect(text).toContain("booking is confirmed only after your confirmation");
    expect(text).not.toContain("Booking confirmed!");
    expect(text).toContain("Fare estimate unavailable; please quote.");
    expect(text).not.toContain("Estimated total:");
    expect(text).not.toContain("One-way road distance:");
    expect(text).not.toContain("Distance calculation:");
    expect(text).not.toContain("Estimated journey distance:");
  });

  it("includes the verified route and fare breakdown when supplied", () => {
    const values = { ...booking, carType: "7-seater" as const, waitingHours: "2" };
    const fare = getFareEstimate(100.125, "7-seater", 2)!;
    const text = formatBookingEnquiry(values, fare);
    for (const detail of ["Car type: 7 seater", "Distance rate: ₹25/km", "Waiting hours: 2", "One-way road distance: 100.125 km", "Distance calculation: One Way × 1", "Estimated journey distance: 100.125 km", "Estimated distance fare: ₹2,503.13", "Estimated waiting charge: ₹150", "Estimated total: ₹2,653.13"]) {
      expect(text).toContain(detail);
    }
    expect(text).toContain("Fare estimate only");
    expect(text).not.toContain("Fare estimate unavailable");
  });

  it("explains a round-trip estimate as twice the one-way road distance", () => {
    const fare = getFareEstimate(200, "5-seater", 0)!;
    const text = formatBookingEnquiry({ ...booking, tripType: "Round Trip" }, fare);
    expect(text).toContain("Trip type: Round Trip");
    expect(text).toContain("One-way road distance: 100 km");
    expect(text).toContain("Distance calculation: One Way × 2");
    expect(text).toContain("Estimated journey distance: 200 km");
    expect(text).not.toContain("Estimated routed distance:");
  });

  it("omits a stale estimate after a car or waiting-hours change", () => {
    const oldFare = getFareEstimate(100, "5-seater", 0)!;
    const changedCar = formatBookingEnquiry({ ...booking, carType: "7-seater" }, oldFare);
    const changedWaiting = formatBookingEnquiry({ ...booking, waitingHours: "2" }, oldFare);
    expect(changedCar).not.toContain("Estimated total:");
    expect(changedWaiting).not.toContain("Estimated total:");
    expect(changedCar).toContain("Fare estimate unavailable; please quote.");
  });

  it("omits an inconsistent estimate rather than quoting a fabricated total", () => {
    const fare = getFareEstimate(100, "5-seater")!;
    const text = formatBookingEnquiry(booking, { ...fare, total: 1 });
    expect(text).toContain("Fare estimate unavailable; please quote.");
    expect(text).not.toContain("Estimated total:");
  });

  it("makes an omitted optional requirement clear to the business", () => {
    expect(formatBookingEnquiry({ ...booking, requirements: " " })).toContain(
      "None specified",
    );
  });

  it("keeps the chosen service separate from one-way or round-trip travel", () => {
    const temple = formatBookingEnquiry({ ...booking, tripType: "Round Trip", serviceName: " Temple Visits " });
    expect(temple).toContain("Trip type: Round Trip");
    expect(temple).toContain("Service: Temple Visits");
    expect(temple).not.toContain("Trip type: Temple Visit");
    const corporate = formatBookingEnquiry({ ...booking, tripType: "One Way", serviceName: "Corporate Trips" });
    expect(corporate).toContain("Trip type: One Way");
    expect(corporate).toContain("Service: Corporate Trips");
  });

  it("omits the service line for a general booking enquiry", () => {
    expect(formatBookingEnquiry({ ...booking, serviceName: " " })).not.toContain("Service:");
  });

  it("formats a contact message without requiring travel details", () => {
    const text = formatContactEnquiry({
      name: "  Arun ",
      mobile: "9629372947",
      message: " Please call about a corporate journey. ",
    });
    expect(text).toContain("Name: Arun");
    expect(text).toContain("Mobile: +919629372947");
    expect(text).toContain("Please call about a corporate journey.");
    expect(text).not.toContain("Pickup date:");
  });

  it("opens a prepared enquiry for the customer to send", () => {
    const open = vi.fn();
    vi.stubGlobal("window", { open });
    const text = formatBookingEnquiry(booking);
    const link = openWhatsAppEnquiry(text);
    expect(open).toHaveBeenCalledExactlyOnceWith(
      getWhatsAppLink(text),
      "_blank",
      "noopener,noreferrer",
    );
    expect(new URL(link).searchParams.get("text")).toBe(text);
  });
});

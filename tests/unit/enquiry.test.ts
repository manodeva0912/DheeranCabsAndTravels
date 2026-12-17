import { afterEach, describe, expect, it, vi } from "vitest";
import { business } from "@/config/business";
import {
  formatBookingEnquiry,
  formatContactEnquiry,
  getWhatsAppLink,
  openWhatsAppEnquiry,
} from "@/lib/enquiry";
import type { BookingValues } from "@/lib/validation";

const booking: BookingValues = {
  name: "  Meena  ",
  mobile: "78458 69115",
  pickup: "Erode railway station",
  drop: "Ooty & Coonoor",
  date: "2027-01-01",
  time: "07:15",
  tripType: "Tour Package",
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
      "Tour Package",
      "Passengers: 3",
      booking.requirements,
    ])
      expect(text).toContain(detail);
    expect(text).toContain("booking is confirmed only after your confirmation");
    expect(text).not.toContain("Booking confirmed!");
  });

  it("makes an omitted optional requirement clear to the business", () => {
    expect(formatBookingEnquiry({ ...booking, requirements: " " })).toContain(
      "None specified",
    );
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

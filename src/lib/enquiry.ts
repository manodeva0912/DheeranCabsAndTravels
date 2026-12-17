import { business } from "@/config/business";
import {
  normalizeIndianMobile,
  type BookingValues,
  type ContactValues,
} from "@/lib/validation";

export function getWhatsAppLink(message: string): string {
  return `https://wa.me/${business.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function formatBookingEnquiry(values: BookingValues): string {
  const pickupDate = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${values.date}T${values.time}:00+05:30`));

  return [
    `*Booking enquiry — ${business.name}*`,
    "",
    `Name: ${values.name.trim()}`,
    `Mobile: ${normalizeIndianMobile(values.mobile) ?? values.mobile.trim()}`,
    `Trip type: ${values.tripType}`,
    `Pickup: ${values.pickup.trim()}`,
    `Drop: ${values.drop.trim()}`,
    `Pickup date: ${pickupDate}`,
    `Pickup time: ${values.time} IST`,
    `Passengers: ${values.passengers}`,
    `Additional requirements: ${values.requirements.trim() || "None specified"}`,
    "",
    "Please share availability and a quote. I understand this is an enquiry and my booking is confirmed only after your confirmation.",
  ].join("\n");
}

export function formatContactEnquiry(values: ContactValues): string {
  return [
    `*Website enquiry — ${business.name}*`,
    "",
    `Name: ${values.name.trim()}`,
    `Mobile: ${normalizeIndianMobile(values.mobile) ?? values.mobile.trim()}`,
    "",
    values.message.trim(),
  ].join("\n");
}

export function openWhatsAppEnquiry(message: string): string {
  const link = getWhatsAppLink(message);
  window.open(link, "_blank", "noopener,noreferrer");
  return link;
}

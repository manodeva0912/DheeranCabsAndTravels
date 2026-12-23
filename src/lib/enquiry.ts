import { business } from "@/config/business";
import { getCarType, waitingRatePerHour } from "@/config/pricing";
import { formatINR, isFareEstimate, type FareEstimate } from "@/lib/fare";
import {
  normalizeIndianMobile,
  type BookingValues,
  type ContactValues,
} from "@/lib/validation";

export function getWhatsAppLink(message: string): string {
  return `https://wa.me/${business.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

export function formatBookingEnquiry(values: BookingValues, estimate?: FareEstimate | null): string {
  const pickupDate = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${values.date}T${values.time}:00+05:30`));
  const carType = getCarType(values.carType);
  const validEstimate = isFareEstimate(estimate)
    && estimate.carTypeId === values.carType
    && estimate.waitingHours === Number(values.waitingHours)
    ? estimate
    : null;
  const fareLines = validEstimate ? [
    `One-way road distance: ${validEstimate.distanceKm / (values.tripType === "Round Trip" ? 2 : 1)} km`,
    `Distance calculation: One Way × ${values.tripType === "Round Trip" ? 2 : 1}`,
    `Estimated journey distance: ${validEstimate.distanceKm} km`,
    `Estimated distance fare: ${formatINR(validEstimate.distanceFare)}`,
    `Estimated waiting charge: ${formatINR(validEstimate.waitingFare)}`,
    `Estimated total: ${formatINR(validEstimate.total)}`,
    "Fare estimate only; please confirm the final fare and availability.",
  ] : ["Fare estimate unavailable; please quote."];

  return [
    `*Booking enquiry — ${business.name}*`,
    "",
    `Name: ${values.name.trim()}`,
    `Mobile: ${normalizeIndianMobile(values.mobile) ?? values.mobile.trim()}`,
    `Trip type: ${values.tripType}`,
    ...(values.serviceName?.trim() ? [`Service: ${values.serviceName.trim()}`] : []),
    `Car type: ${carType?.label ?? "Please confirm"}`,
    ...(carType ? [`Distance rate: ${formatINR(carType.ratePerKm)}/km`] : []),
    `Pickup: ${values.pickup.trim()}`,
    `Drop: ${values.drop.trim()}`,
    `Pickup date: ${pickupDate}`,
    `Pickup time: ${values.time} IST`,
    `Passengers: ${values.passengers}`,
    `Waiting hours: ${values.waitingHours}`,
    `Waiting rate: ${formatINR(waitingRatePerHour)}/hour`,
    `Additional requirements: ${values.requirements.trim() || "None specified"}`,
    "",
    ...fareLines,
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

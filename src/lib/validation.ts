import { z } from "zod";
import { tripTypes } from "@/config/business";
import { carTypeIds, getCarType } from "@/config/pricing";

/** Accept a ten-digit Indian mobile, optionally prefixed with 0, 91 or +91. */
export function normalizeIndianMobile(value: string): string | null {
  const input = value.trim();
  if (!/^[+\d\s()-]+$/.test(input)) return null;
  const digits = input.replace(/\D/g, "");
  // A plus sign denotes an international country prefix, never a separator.
  if (
    input.includes("+") &&
    (!/^(?:\+91|\(\+91\))[\d\s()-]*$/.test(input) || digits.length !== 12)
  )
    return null;
  const local =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;

  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

/** Dates in the form use the business's timezone, regardless of visitor locale. */
export function getIndiaDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    Number.isFinite(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

const customerName = z
  .string()
  .trim()
  .min(2, "Please enter your name (at least 2 characters).")
  .max(80, "Please keep your name under 80 characters.");

const mobileNumber = z
  .string()
  .trim()
  .min(1, "Please enter your mobile number.")
  .max(24, "Please enter a valid Indian mobile number.")
  .refine(
    (value) => normalizeIndianMobile(value) !== null,
    "Enter a valid 10-digit Indian mobile number, with or without +91.",
  );

const location = z
  .string()
  .trim()
  .min(2, "Please enter a location (at least 2 characters).")
  .max(160, "Please keep the location under 160 characters.");

export const bookingSchema = z
  .object({
    name: customerName,
    mobile: mobileNumber,
    pickup: location,
    drop: location,
    date: z
      .string()
      .refine(isCalendarDate, "Please choose a valid pickup date."),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please choose a pickup time."),
    tripType: z.enum(tripTypes),
    serviceName: z.string().trim().max(80, "Please keep the service name within 80 characters.").default(""),
    carType: z.enum(carTypeIds, { error: "Please choose a car type." }).default("5-seater"),
    waitingHours: z.string().trim()
      .max(12, "Enter waiting hours between 0 and 72.")
      .regex(/^(?:\d+(?:\.\d+)?|\.\d+)$/, "Enter waiting hours as a number between 0 and 72.")
      .refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 72,
        "Enter waiting hours between 0 and 72.")
      .default("0"),
    passengers: z
      .string()
      .regex(/^[1-9]\d?$/, "Enter a whole number of passengers, starting from 1."),
    requirements: z
      .string()
      .trim()
      .max(1000, "Please keep additional details under 1,000 characters."),
  })
  .superRefine((values, context) => {
    const carType = getCarType(values.carType);
    if (carType && Number(values.passengers) > carType.seats) {
      context.addIssue({
        code: "custom",
        path: ["passengers"],
        message: `Choose up to ${carType.seats} passengers for the ${carType.label}.`,
      });
    }
    if (
      !isCalendarDate(values.date) ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(values.time)
    )
      return;
    const pickup = new Date(`${values.date}T${values.time}:00+05:30`);
    if (pickup.getTime() <= Date.now()) {
      context.addIssue({
        code: "custom",
        path: values.date < getIndiaDate() ? ["date"] : ["time"],
        message: "Choose a future pickup date and time (India Standard Time).",
      });
    }
  });

export const contactSchema = z.object({
  name: customerName,
  mobile: mobileNumber,
  message: z
    .string()
    .trim()
    .min(10, "Please tell us a little more (at least 10 characters).")
    .max(2000, "Please keep your message under 2,000 characters."),
});

export type BookingInput = z.input<typeof bookingSchema>;
export type BookingValues = z.output<typeof bookingSchema>;
export type ContactValues = z.infer<typeof contactSchema>;

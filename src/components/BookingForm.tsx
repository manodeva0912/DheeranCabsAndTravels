"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { services, tripTypes, type TripType } from "@/config/business";
import { formatBookingEnquiry, openWhatsAppEnquiry } from "@/lib/enquiry";
import {
  bookingSchema,
  getIndiaDate,
  type BookingValues,
} from "@/lib/validation";

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <span className="field-error" id={id}>
      {message}
    </span>
  ) : null;
}

export function BookingForm({ className = "" }: { className?: string }) {
  // Refresh the native date picker on focus so a statically built page never
  // keeps an old minimum date. The schema independently checks the exact time.
  const [minimumDate, setMinimumDate] = useState("");
  const [whatsappLink, setWhatsappLink] = useState("");
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, submitCount },
  } = useForm<BookingValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      name: "",
      mobile: "",
      pickup: "",
      drop: "",
      date: "",
      time: "",
      tripType: "Local",
      passengers: "1",
      requirements: "",
    },
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: true,
  });

  useEffect(() => {
    const applySelection = (tripType: unknown, destination: unknown) => {
      const selected = tripTypes.find((type) => type === tripType);
      if (selected)
        setValue("tripType", selected, {
          shouldDirty: true,
          shouldValidate: false,
        });
      if (typeof destination === "string" && destination.trim()) {
        setValue("drop", destination.trim().slice(0, 160), {
          shouldDirty: true,
        });
      }
      setWhatsappLink("");
    };

    const onSelectTrip = (event: Event) => {
      const detail = (
        event as CustomEvent<{ tripType?: TripType; destination?: string }>
      ).detail;
      if (detail) applySelection(detail.tripType, detail.destination);
    };

    const query = new URLSearchParams(window.location.search);
    const service = query.get("service");
    const selectedService = services.find((item) => item.id === service);
    applySelection(
      selectedService?.tripType ?? service,
      query.get("destination"),
    );
    window.addEventListener("select-trip", onSelectTrip);
    return () => window.removeEventListener("select-trip", onSelectTrip);
  }, [setValue]);

  const submit = (values: BookingValues) => {
    setWhatsappLink(openWhatsAppEnquiry(formatBookingEnquiry(values)));
  };

  const hasErrors = submitCount > 0 && Object.keys(errors).length > 0;

  return (
    <form
      className={`booking-form ${className}`.trim()}
      onSubmit={handleSubmit(submit)}
      onChange={() => {
        if (whatsappLink) setWhatsappLink("");
      }}
      noValidate
      aria-label="Cab booking enquiry"
    >
      <div className="form-grid">
        <div className="form-field">
          <label className="field-label" htmlFor="booking-name">
            Your name <span aria-hidden="true">*</span>
          </label>
          <input
            {...register("name")}
            className="form-input"
            id="booking-name"
            placeholder="Full name"
            autoComplete="name"
            maxLength={80}
            required
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "booking-name-error" : undefined}
          />
          <FieldError id="booking-name-error" message={errors.name?.message} />
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="booking-mobile">
            Mobile number <span aria-hidden="true">*</span>
          </label>
          <input
            {...register("mobile")}
            className="form-input"
            id="booking-mobile"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="Your 10-digit mobile number"
            maxLength={24}
            required
            aria-invalid={Boolean(errors.mobile)}
            aria-describedby={
              errors.mobile ? "booking-mobile-error" : undefined
            }
          />
          <FieldError
            id="booking-mobile-error"
            message={errors.mobile?.message}
          />
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="booking-pickup">
            Pickup location <span aria-hidden="true">*</span>
          </label>
          <input
            {...register("pickup")}
            className="form-input"
            id="booking-pickup"
            placeholder="Where shall we pick you up?"
            autoComplete="off"
            maxLength={160}
            required
            aria-invalid={Boolean(errors.pickup)}
            aria-describedby={
              errors.pickup ? "booking-pickup-error" : undefined
            }
          />
          <FieldError
            id="booking-pickup-error"
            message={errors.pickup?.message}
          />
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="booking-drop">
            Drop location <span aria-hidden="true">*</span>
          </label>
          <input
            {...register("drop")}
            className="form-input"
            id="booking-drop"
            placeholder="Where are you heading?"
            autoComplete="off"
            maxLength={160}
            required
            aria-invalid={Boolean(errors.drop)}
            aria-describedby={errors.drop ? "booking-drop-error" : undefined}
          />
          <FieldError id="booking-drop-error" message={errors.drop?.message} />
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="booking-date">
            Pickup date <span aria-hidden="true">*</span>
          </label>
          <input
            {...register("date")}
            className="form-input"
            id="booking-date"
            type="date"
            min={minimumDate || undefined}
            onFocus={() => setMinimumDate(getIndiaDate())}
            required
            aria-invalid={Boolean(errors.date)}
            aria-describedby={
              errors.date
                ? "booking-date-error booking-timezone"
                : "booking-timezone"
            }
          />
          <FieldError id="booking-date-error" message={errors.date?.message} />
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="booking-time">
            Pickup time <span aria-hidden="true">*</span>
          </label>
          <input
            {...register("time")}
            className="form-input"
            id="booking-time"
            type="time"
            required
            aria-invalid={Boolean(errors.time)}
            aria-describedby={
              errors.time
                ? "booking-time-error booking-timezone"
                : "booking-timezone"
            }
          />
          <FieldError id="booking-time-error" message={errors.time?.message} />
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="booking-trip-type">
            Trip type <span aria-hidden="true">*</span>
          </label>
          <select
            {...register("tripType")}
            className="form-input"
            id="booking-trip-type"
            required
            aria-invalid={Boolean(errors.tripType)}
            aria-describedby={
              errors.tripType ? "booking-trip-type-error" : undefined
            }
          >
            {tripTypes.map((type) => (
              <option value={type} key={type}>
                {type}
              </option>
            ))}
          </select>
          <FieldError
            id="booking-trip-type-error"
            message={errors.tripType?.message}
          />
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="booking-passengers">
            Passengers <span aria-hidden="true">*</span>
          </label>
          <input
            {...register("passengers")}
            className="form-input"
            id="booking-passengers"
            type="number"
            inputMode="numeric"
            min="1"
            max="50"
            step="1"
            required
            aria-invalid={Boolean(errors.passengers)}
            aria-describedby={
              errors.passengers ? "booking-passengers-error" : undefined
            }
          />
          <FieldError
            id="booking-passengers-error"
            message={errors.passengers?.message}
          />
        </div>

        <div className="form-field field-wide">
          <label className="field-label" htmlFor="booking-requirements">
            Anything else? <span className="field-optional">(optional)</span>
          </label>
          <textarea
            {...register("requirements")}
            className="form-input"
            id="booking-requirements"
            placeholder="Return journey, stops, luggage or special requests…"
            rows={2}
            maxLength={1000}
            aria-invalid={Boolean(errors.requirements)}
            aria-describedby={
              errors.requirements ? "booking-requirements-error" : undefined
            }
          />
          <FieldError
            id="booking-requirements-error"
            message={errors.requirements?.message}
          />
        </div>
      </div>

      <p className="form-note" id="booking-timezone">
        All pickup times are in India Standard Time.{" "}
        <span aria-hidden="true">*</span> Required fields.
      </p>

      {hasErrors ? (
        <p className="field-error" role="alert">
          Please check the highlighted fields before continuing.
        </p>
      ) : null}

      <button
        className="button button-dark form-submit"
        type="submit"
        disabled={isSubmitting}
      >
        <MessageCircle size={18} aria-hidden="true" />
        {isSubmitting ? "Preparing your enquiry…" : "Enquire on WhatsApp"}
        <ArrowUpRight size={18} aria-hidden="true" />
      </button>
      <p className="form-note">
        Review and send your enquiry in WhatsApp. We’ll confirm availability and
        the fare with you.
      </p>

      {whatsappLink ? (
        <div className="form-status" role="status">
          <p>
            Your enquiry is ready. Our team will confirm availability, fare and
            your booking with you.
          </p>
          <a href={whatsappLink} target="_blank" rel="noopener noreferrer">
            Continue in WhatsApp <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      ) : null}
    </form>
  );
}

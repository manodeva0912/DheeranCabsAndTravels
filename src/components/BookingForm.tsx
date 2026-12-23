"use client";

import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowUpRight,
  CarFront,
  Clock3,
  LoaderCircle,
  MapPin,
  MessageCircle,
  RotateCcw,
  Route,
  Users,
} from "lucide-react";
import { services, tripTypes, type TripType } from "@/config/business";
import { carTypes, getCarType, waitingRatePerHour } from "@/config/pricing";
import { formatINR, getFareEstimate } from "@/lib/fare";
import {
  forJourney,
  getRoadRoute,
  type PlaceSelection,
  type RouteResult,
} from "@/lib/maps";
import { LocationAutocomplete } from "@/components/LocationAutocomplete";
import { formatBookingEnquiry, openWhatsAppEnquiry } from "@/lib/enquiry";
import {
  bookingSchema,
  getIndiaDate,
  type BookingInput,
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
  const [pickupPlace, setPickupPlace] = useState<PlaceSelection | null>(null);
  const [dropPlace, setDropPlace] = useState<PlaceSelection | null>(null);
  const [routeAttempt, setRouteAttempt] = useState(0);
  const [routeReply, setRouteReply] = useState<{
    key: string;
    data?: RouteResult;
    error?: string;
  } | null>(null);
  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting, submitCount },
  } = useForm<BookingInput, unknown, BookingValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: {
      name: "",
      mobile: "",
      pickup: "",
      drop: "",
      date: "",
      time: "",
      tripType: "One Way",
      serviceName: "",
      passengers: "1",
      carType: "5-seater",
      waitingHours: "0",
      requirements: "",
    },
    mode: "onSubmit",
    reValidateMode: "onChange",
    shouldFocusError: true,
  });

  const pickupText = useWatch({ control, name: "pickup" });
  const dropText = useWatch({ control, name: "drop" });
  const tripType = useWatch({ control, name: "tripType" });
  const serviceName = useWatch({ control, name: "serviceName" }) ?? "";
  const selectedCarId = useWatch({ control, name: "carType" }) ?? "5-seater";
  const waitingHoursText = useWatch({ control, name: "waitingHours" }) ?? "0";
  const selectedCar = getCarType(selectedCarId) ?? carTypes[0];
  const activePickup = pickupPlace?.label === pickupText ? pickupPlace : null;
  const activeDrop = dropPlace?.label === dropText ? dropPlace : null;
  const roundTrip = tripType === "Round Trip";
  const routeKey =
    activePickup && activeDrop
      ? JSON.stringify([
          "one-way-v2",
          activePickup.id,
          activePickup.latitude,
          activePickup.longitude,
          activeDrop.id,
          activeDrop.latitude,
          activeDrop.longitude,
          routeAttempt,
        ])
      : null;
  const currentReply = routeReply?.key === routeKey ? routeReply : null;
  const routeData = currentReply?.data ? forJourney(currentReply.data, roundTrip) : undefined;
  const isRouting = Boolean(routeKey && routeReply?.key !== routeKey);
  const waitingHours = waitingHoursText.trim() ? Number(waitingHoursText) : NaN;
  const estimate = routeData
    ? getFareEstimate(routeData.distanceKm, selectedCarId, waitingHours)
    : null;

  useEffect(() => {
    if (!routeKey || !activePickup || !activeDrop) return;
    const controller = new AbortController();
    getRoadRoute(
      {
        pickup: {
          latitude: activePickup.latitude,
          longitude: activePickup.longitude,
        },
        drop: {
          latitude: activeDrop.latitude,
          longitude: activeDrop.longitude,
        },
        roundTrip: false,
      },
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setRouteReply({ key: routeKey, data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setRouteReply({
            key: routeKey,
            error:
              error instanceof Error
                ? error.message
                : "We couldn’t calculate this route. Please try again.",
          });
      });
    return () => controller.abort();
  }, [routeKey, activePickup, activeDrop]);

  useEffect(() => {
    const applySelection = (
      tripType: unknown,
      destination: unknown,
      carType?: unknown,
      serviceName?: unknown,
    ) => {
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
      if (typeof carType === "string" && getCarType(carType)) {
        setValue("carType", carType as BookingValues["carType"], {
          shouldDirty: true,
          shouldValidate: false,
        });
      }
      const selectedService = services.find((service) => service.title === serviceName);
      if (selectedService) setValue("serviceName", selectedService.title, { shouldDirty: true });
      setWhatsappLink("");
    };

    const onSelectTrip = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          tripType?: TripType;
          destination?: string;
          carType?: string;
          serviceName?: string;
        }>
      ).detail;
      if (detail)
        applySelection(detail.tripType, detail.destination, detail.carType, detail.serviceName);
    };

    const query = new URLSearchParams(window.location.search);
    const service = query.get("service");
    const selectedService = services.find((item) => item.id === service);
    applySelection(
      selectedService?.tripType ?? service,
      query.get("destination"),
      undefined,
      selectedService?.title,
    );
    window.addEventListener("select-trip", onSelectTrip);
    return () => window.removeEventListener("select-trip", onSelectTrip);
  }, [setValue]);

  const submit = (values: BookingValues) => {
    const currentEstimate =
      values.pickup === activePickup?.label &&
      values.drop === activeDrop?.label &&
      values.tripType === tripType
        ? estimate
        : null;
    setWhatsappLink(
      openWhatsAppEnquiry(formatBookingEnquiry(values, currentEstimate)),
    );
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
      <input type="hidden" {...register("serviceName")} />
      {serviceName ? <div className="booking-service-tag"><span>Service: <strong>{serviceName}</strong></span><button type="button" onClick={() => setValue("serviceName", "", { shouldDirty: true })} aria-label="Clear selected service">Clear</button></div> : null}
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

        <Controller
          control={control}
          name="pickup"
          render={({ field }) => (
            <LocationAutocomplete
              id="booking-pickup"
              label="Pickup location"
              value={field.value}
              placeholder="Search pickup location"
              required
              inputRef={field.ref}
              onBlur={field.onBlur}
              error={errors.pickup?.message}
              onChange={(value) => {
                field.onChange(value);
                setPickupPlace(null);
              }}
              onClearSelection={() => setPickupPlace(null)}
              onSelect={(place) => {
                field.onChange(place.label);
                setPickupPlace(place);
              }}
            />
          )}
        />
        <Controller
          control={control}
          name="drop"
          render={({ field }) => (
            <LocationAutocomplete
              id="booking-drop"
              label="Drop location"
              value={field.value}
              placeholder="Search drop location"
              required
              inputRef={field.ref}
              onBlur={field.onBlur}
              error={errors.drop?.message}
              onChange={(value) => {
                field.onChange(value);
                setDropPlace(null);
              }}
              onClearSelection={() => setDropPlace(null)}
              onSelect={(place) => {
                field.onChange(place.label);
                setDropPlace(place);
              }}
            />
          )}
        />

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
            max={selectedCar.seats}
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

        <fieldset className="car-selector field-wide">
          <legend className="field-label">
            Choose your car <span aria-hidden="true">*</span>
          </legend>
          <div className="car-type-grid">
            {carTypes.map((car) => (
              <label
                className={`car-type-option ${selectedCarId === car.id ? "is-selected" : ""}`}
                key={car.id}
              >
                <input
                  {...register("carType")}
                  type="radio"
                  value={car.id}
                  aria-describedby={
                    errors.carType ? "booking-car-type-error" : undefined
                  }
                />
                <span className="car-type-icon">
                  <CarFront size={25} strokeWidth={1.6} />
                </span>
                <span className="car-type-details">
                  <strong>{car.label}</strong>
                  <small>
                    <Users size={12} /> {car.seats} seats
                  </small>
                </span>
                <span className="car-type-price">
                  <strong>{formatINR(car.ratePerKm)}</strong>
                  <small>/ km</small>
                </span>
                <span className="car-type-check" aria-hidden="true" />
              </label>
            ))}
          </div>
          <FieldError
            id="booking-car-type-error"
            message={errors.carType?.message}
          />
        </fieldset>

        <div className="form-field waiting-hours-field">
          <label className="field-label" htmlFor="booking-waiting-hours">
            Expected waiting time{" "}
            <span className="field-optional">(hours)</span>
          </label>
          <input
            {...register("waitingHours")}
            id="booking-waiting-hours"
            className="form-input"
            type="number"
            inputMode="decimal"
            min="0"
            max="72"
            step="any"
            aria-invalid={Boolean(errors.waitingHours)}
            aria-describedby={
              errors.waitingHours
                ? "booking-waiting-hours-error booking-waiting-note"
                : "booking-waiting-note"
            }
          />
          <FieldError
            id="booking-waiting-hours-error"
            message={errors.waitingHours?.message}
          />
        </div>
        <div className="waiting-info" id="booking-waiting-note">
          <Clock3 size={19} />
          <p>
            <strong>
              Waiting charges: {formatINR(waitingRatePerHour)}/hour
            </strong>
            <span>
              Enter 0 if no waiting is planned. The final waiting charge uses actual waiting time.
            </span>
          </p>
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

      <div
        className="fare-summary"
        aria-label="Trip fare estimate"
        aria-live="polite"
        aria-atomic="true"
      >
        <div className="fare-summary-heading">
          <span>
            <Route size={19} /> YOUR TRIP ESTIMATE
          </span>
          <span className="fare-estimate-label">ESTIMATE</span>
        </div>
        {!routeKey ? (
          <div className="fare-placeholder">
            <MapPin size={23} />
            <p>
              Select pickup and drop from the map suggestions to calculate road
              distance and your fare.
            </p>
          </div>
        ) : null}
        {isRouting ? (
          <div className="fare-placeholder" role="status">
            <LoaderCircle size={22} className="loading-spin" />
            <p>Finding your driving route and distance…</p>
          </div>
        ) : null}
        {currentReply?.error ? (
          <div className="fare-route-error" role="status">
            <p>{currentReply.error}</p>
            <button
              type="button"
              className="text-link"
              onClick={() => setRouteAttempt((value) => value + 1)}
            >
              <RotateCcw size={14} /> Try route again
            </button>
            <small>You can still send an enquiry for a personal quote.</small>
          </div>
        ) : null}
        {routeData ? (
          <>
            <div className="fare-distance">
              <div>
                <small>
                  {roundTrip
                    ? "ROUND-TRIP ESTIMATED DISTANCE"
                    : "ONE-WAY ROAD DISTANCE"}
                </small>
                <strong>
                  {new Intl.NumberFormat("en-IN", {
                    maximumFractionDigits: 2,
                  }).format(routeData.distanceKm)}{" "}
                  <span>km</span>
                </strong>
              </div>
              <span>
                {selectedCar.label}
                <br />
                <strong>{formatINR(selectedCar.ratePerKm)}/km</strong>
              </span>
            </div>
            {roundTrip ? (
              <p className="fare-route-note">
                {new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(routeData.oneWayDistanceKm)} km one way × 2 = {new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(routeData.distanceKm)} km round trip.
              </p>
            ) : null}
            {estimate ? (
              <>
                <dl className="fare-breakdown">
                  <div>
                    <dt>Distance fare ({formatINR(estimate.ratePerKm)}/km)</dt>
                    <dd>{formatINR(estimate.distanceFare)}</dd>
                  </div>
                  <div>
                    <dt>
                      Waiting ({estimate.waitingHours} hr ×{" "}
                      {formatINR(waitingRatePerHour)})
                    </dt>
                    <dd>{formatINR(estimate.waitingFare)}</dd>
                  </div>
                </dl>
                <div className="fare-total">
                  <span>Estimated total</span>
                  <strong>{formatINR(estimate.total)}</strong>
                </div>
              </>
            ) : (
              <p className="fare-route-note">
                Enter valid waiting hours to calculate your total.
              </p>
            )}
            <p className="fare-disclaimer">
              Estimate based on the driving route and entered waiting time.
              Actual waiting time, route and final fare are confirmed with your
              booking.
            </p>
          </>
        ) : null}
        <p className="maps-attribution">
          Map data ©{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
          >
            OpenStreetMap contributors
          </a>{" "}
          · Road routing by OSRM
        </p>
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
        disabled={isSubmitting || isRouting}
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

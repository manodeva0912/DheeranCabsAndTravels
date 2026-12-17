"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpRight, MessageCircle } from "lucide-react";
import { formatContactEnquiry, openWhatsAppEnquiry } from "@/lib/enquiry";
import { contactSchema, type ContactValues } from "@/lib/validation";

export function ContactForm({ className = "" }: { className?: string }) {
  const [whatsappLink, setWhatsappLink] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, submitCount },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", mobile: "", message: "" },
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const submit = (values: ContactValues) => {
    setWhatsappLink(openWhatsAppEnquiry(formatContactEnquiry(values)));
  };

  return (
    <form
      className={`contact-form ${className}`.trim()}
      onSubmit={handleSubmit(submit)}
      onChange={() => {
        if (whatsappLink) setWhatsappLink("");
      }}
      aria-label="Contact enquiry"
      noValidate
    >
      <div className="form-grid">
        <div className="form-field">
          <label className="field-label" htmlFor="contact-name">
            Your name <span aria-hidden="true">*</span>
          </label>
          <input
            {...register("name")}
            id="contact-name"
            className="form-input"
            placeholder="Full name"
            autoComplete="name"
            maxLength={80}
            required
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "contact-name-error" : undefined}
          />
          {errors.name ? (
            <span id="contact-name-error" className="field-error">
              {errors.name.message}
            </span>
          ) : null}
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="contact-mobile">
            Mobile number <span aria-hidden="true">*</span>
          </label>
          <input
            {...register("mobile")}
            id="contact-mobile"
            className="form-input"
            placeholder="Your 10-digit mobile number"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={24}
            required
            aria-invalid={Boolean(errors.mobile)}
            aria-describedby={
              errors.mobile ? "contact-mobile-error" : undefined
            }
          />
          {errors.mobile ? (
            <span id="contact-mobile-error" className="field-error">
              {errors.mobile.message}
            </span>
          ) : null}
        </div>

        <div className="form-field field-wide">
          <label className="field-label" htmlFor="contact-message">
            How can we help? <span aria-hidden="true">*</span>
          </label>
          <textarea
            {...register("message")}
            id="contact-message"
            className="form-input"
            placeholder="Tell us about your travel plans…"
            rows={4}
            maxLength={2000}
            required
            aria-invalid={Boolean(errors.message)}
            aria-describedby={
              errors.message ? "contact-message-error" : undefined
            }
          />
          {errors.message ? (
            <span id="contact-message-error" className="field-error">
              {errors.message.message}
            </span>
          ) : null}
        </div>
      </div>

      {submitCount > 0 && Object.keys(errors).length > 0 ? (
        <p className="field-error" role="alert">
          Please check the highlighted fields before continuing.
        </p>
      ) : null}

      <button
        type="submit"
        className="button button-yellow form-submit"
        disabled={isSubmitting}
      >
        <MessageCircle size={18} aria-hidden="true" />
        {isSubmitting ? "Preparing your enquiry…" : "Send enquiry on WhatsApp"}
        <ArrowUpRight size={18} aria-hidden="true" />
      </button>
      <p className="form-note">
        Review and send your message in WhatsApp.{" "}
        <span aria-hidden="true">*</span> Required fields.
      </p>

      {whatsappLink ? (
        <div className="form-status" role="status">
          <p>Your message is ready to send in WhatsApp.</p>
          <a href={whatsappLink} target="_blank" rel="noopener noreferrer">
            Continue in WhatsApp <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      ) : null}
    </form>
  );
}

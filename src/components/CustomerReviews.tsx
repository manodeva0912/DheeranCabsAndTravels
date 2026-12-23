"use client";

import { useEffect, useState } from "react";
import { useController, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, ArrowUpRight, CheckCircle2, LoaderCircle, MessageSquareQuote, Star } from "lucide-react";
import { reviewSchema, type PublishedReview, type ReviewSubmission } from "@/lib/review-validation";
import styles from "./CustomerReviews.module.css";

type ReviewResponse = {
  reviews?: PublishedReview[];
  review?: PublishedReview;
  error?: string;
  fields?: Partial<Record<keyof ReviewSubmission, string[]>>;
};

const defaults: ReviewSubmission = { name: "", rating: 0, message: "", consent: false, website: "" };
const stars = [1, 2, 3, 4, 5];
class ReviewRequestError extends Error {}

export function CustomerReviews() {
  const [reviews, setReviews] = useState<PublishedReview[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [published, setPublished] = useState(false);
  const { register, control, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<ReviewSubmission>({
    resolver: zodResolver(reviewSchema),
    defaultValues: defaults,
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
  const { field: ratingControl } = useController({ control, name: "rating" });
  const rating = useWatch({ control, name: "rating" });
  const active = reviews[index % Math.max(1, reviews.length)];

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/reviews", { cache: "no-store", signal: controller.signal });
        const data: ReviewResponse = await response.json();
        if (!response.ok || !Array.isArray(data.reviews)) throw new ReviewRequestError(data.error || "Reviews could not be loaded. Please try again later.");
        setReviews(data.reviews);
        setLoadError("");
      } catch (error) {
        if (!controller.signal.aborted) setLoadError(error instanceof ReviewRequestError ? error.message : "Reviews could not be loaded. Please try again later.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, []);

  const submit = async (values: ReviewSubmission) => {
    setPublished(false);
    setSubmitError("");
    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data: ReviewResponse = await response.json();
      if (!response.ok || !data.review) {
        if (data.fields) {
          for (const field of ["name", "rating", "message", "consent"] as const) {
            if (data.fields[field]?.[0]) setError(field, { type: "server", message: data.fields[field][0] });
          }
        }
        throw new ReviewRequestError(data.error || "Your review could not be saved. Please try again.");
      }
      const saved = data.review;
      // Display only the server's committed record; never synthesize a successful review.
      setReviews((current) => [saved, ...current.filter((review) => review.id !== saved.id)].slice(0, 30));
      setIndex(0);
      setLoading(false);
      setLoadError("");
      reset(defaults);
      setPublished(true);
      // A fresh server list includes reviews submitted by other visitors as well.
      try {
        const refresh = await fetch("/api/reviews", { cache: "no-store" });
        const refreshed: ReviewResponse = await refresh.json();
        if (refresh.ok && Array.isArray(refreshed.reviews)) {
          setReviews(refreshed.reviews);
          const savedIndex = refreshed.reviews.findIndex((review) => review.id === saved.id);
          setIndex(savedIndex < 0 ? 0 : savedIndex);
        }
      } catch { /* The committed review remains visible if refresh is interrupted. */ }
    } catch (error) {
      setSubmitError(error instanceof ReviewRequestError ? error.message : "We couldn't confirm your review was saved. Please check the reviews before trying again.");
    }
  };

  return (
    <section id="reviews" className={`section ${styles.section}`} aria-labelledby="customer-reviews-title">
      <div className={`container ${styles.layout}`}>
        <div className={styles.experiences}>
          <div className="eyebrow"><span /> WORDS FROM OUR PASSENGERS</div>
          <h2 id="customer-reviews-title" className={styles.title}>Customer <span>reviews.</span></h2>
          <p className={styles.intro}>Every journey has a story. Share yours and help others plan their next ride.</p>

          <div className={styles.reviewPanel} aria-live="polite" aria-busy={loading}>
            {loading ? (
              <p className={styles.empty}><LoaderCircle size={28} className={styles.spinner} aria-hidden="true" /> Loading customer reviews…</p>
            ) : loadError ? (
              <p className={styles.empty} role="status"><MessageSquareQuote size={32} aria-hidden="true" />{loadError}</p>
            ) : active ? (
              <article className={styles.review} aria-label={`Review by ${active.name}`}>
                <div className={styles.reviewTop}>
                  <div className={styles.reviewStars} role="img" aria-label={`${active.rating} out of 5 stars`}>
                    {stars.map((star) => <Star key={star} size={19} fill={star <= active.rating ? "currentColor" : "none"} aria-hidden="true" />)}
                  </div>
                  <span className={styles.quote} aria-hidden="true">“</span>
                </div>
                <blockquote className={styles.reviewText} tabIndex={0} aria-label="Review text">{active.message}</blockquote>
                <div className={styles.author}>
                  <div className={styles.avatar} aria-hidden="true">{Array.from(active.name)[0]?.toLocaleUpperCase()}</div>
                  <div><strong>{active.name}</strong><time dateTime={active.createdAt}>{new Date(active.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}</time></div>
                </div>
              </article>
            ) : (
              <div className={styles.empty}><MessageSquareQuote size={34} aria-hidden="true" /><h3>Your story could be the first.</h3><p>Travelled with us? We&apos;d love to hear how your journey went.</p></div>
            )}
          </div>
          {reviews.length > 1 ? (
            <div className={styles.controls}>
              <span>Recent reviews <b>{index + 1} / {reviews.length}</b></span>
              <div><button type="button" aria-label="Previous customer review" onClick={() => setIndex((current) => (current - 1 + reviews.length) % reviews.length)}><ArrowLeft size={19} aria-hidden="true" /></button><button type="button" aria-label="Next customer review" onClick={() => setIndex((current) => (current + 1) % reviews.length)}><ArrowRight size={19} aria-hidden="true" /></button></div>
            </div>
          ) : null}
          <p className={styles.publicNote}>Reviews are shared by website visitors and appear as submitted.</p>
        </div>

        <form aria-label="Customer review" className={styles.form} onSubmit={handleSubmit(submit)} noValidate onChange={() => { if (published) setPublished(false); if (submitError) setSubmitError(""); }}>
          <span className={styles.formEyebrow}>HOW WAS YOUR JOURNEY?</span>
          <h3>Leave a little feedback.</h3>
          <p className={styles.formIntro}>Your name, rating and review will be published here immediately.</p>

          <div className={styles.field}>
            <label htmlFor="review-name">Your name <span aria-hidden="true">*</span></label>
            <input {...register("name")} id="review-name" autoComplete="name" placeholder="The name you want to share" maxLength={80} required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "review-name-error" : undefined} />
            {errors.name ? <p id="review-name-error" className={styles.error}>{errors.name.message}</p> : null}
          </div>

          <fieldset className={styles.ratingField} aria-describedby={errors.rating ? "review-rating-error" : "review-rating-hint"}>
            <legend id="review-rating-label">Your rating <span aria-hidden="true">*</span></legend>
            <div className={styles.ratingRow} role="radiogroup" aria-labelledby="review-rating-label" aria-invalid={Boolean(errors.rating)}>
              {stars.map((star) => (
                <label key={star} className={`${styles.starOption} ${rating >= star ? styles.selected : ""}`}>
                  <input name={ratingControl.name} ref={star === 1 ? ratingControl.ref : undefined} type="radio" value={star} checked={ratingControl.value === star} onChange={() => ratingControl.onChange(star)} onBlur={ratingControl.onBlur} aria-label={`${star} ${star === 1 ? "star" : "stars"}`} required />
                  <Star size={24} fill={rating >= star ? "currentColor" : "none"} aria-hidden="true" />
                </label>
              ))}
              <span id="review-rating-hint" className={styles.ratingHint}>{rating ? `${rating} out of 5` : "Choose your rating"}</span>
            </div>
            {errors.rating ? <p id="review-rating-error" className={styles.error}>{errors.rating.message}</p> : null}
          </fieldset>

          <div className={styles.field}>
            <label htmlFor="review-message">Your review <span aria-hidden="true">*</span></label>
            <textarea {...register("message")} id="review-message" rows={4} maxLength={1500} placeholder="Tell us about your ride with Dheeran Cab & Travels…" required aria-invalid={Boolean(errors.message)} aria-describedby={`review-privacy${errors.message ? " review-message-error" : ""}`} />
            {errors.message ? <p id="review-message-error" className={styles.error}>{errors.message.message}</p> : null}
            <p id="review-privacy" className={styles.helper}>10–1,500 characters. Please leave out phone numbers and private booking details.</p>
          </div>
          <div className={styles.honeypot} aria-hidden="true"><label htmlFor="review-website">Website</label><input {...register("website")} id="review-website" tabIndex={-1} autoComplete="off" /></div>

          <div>
            <label className={styles.consent}><input {...register("consent")} type="checkbox" required aria-invalid={Boolean(errors.consent)} aria-describedby={errors.consent ? "review-consent-error" : undefined} /><span>I agree to publish my name, rating and review on this website.</span></label>
            {errors.consent ? <p id="review-consent-error" className={styles.error}>{errors.consent.message}</p> : null}
          </div>

          {submitError ? <p className={styles.errorBanner} role="alert">{submitError}</p> : null}
          {published ? <p className={styles.success} role="status"><CheckCircle2 size={20} aria-hidden="true" />Thank you. Your review has been saved and is now visible on this website.</p> : null}
          <button className={`button button-dark ${styles.submit}`} type="submit" disabled={isSubmitting}>{isSubmitting ? <><LoaderCircle size={18} className={styles.spinner} aria-hidden="true" />Saving your review…</> : <>Publish review<ArrowUpRight size={19} aria-hidden="true" /></>}</button>
        </form>
      </div>
    </section>
  );
}

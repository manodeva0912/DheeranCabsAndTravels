"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Quote } from "lucide-react";

export type CustomerReview = {
  id: string;
  name: string;
  text: string;
  source?: string;
};

/** Pass only authentic, approved customer reviews. Empty data renders no section. */
export function Testimonials({ reviews }: { reviews: CustomerReview[] }) {
  const [index, setIndex] = useState(0);
  if (!reviews.length) return null;
  const review = reviews[index % reviews.length];
  return (
    <section className="section reviews-section" aria-label="Customer reviews">
      <div className="container">
        <div className="eyebrow">WORDS FROM OUR PASSENGERS</div>
        <div className="review-content" aria-live="polite">
          <Quote size={34} />
          <blockquote>
            {review.text}
            <footer>
              {review.name}
              {review.source ? <span> · {review.source}</span> : null}
            </footer>
          </blockquote>
        </div>
        {reviews.length > 1 ? (
          <div className="review-controls">
            <button
              type="button"
              className="icon-button"
              aria-label="Previous review"
              onClick={() =>
                setIndex((index + reviews.length - 1) % reviews.length)
              }
            >
              <ArrowLeft />
            </button>
            <span>
              {index + 1} / {reviews.length}
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label="Next review"
              onClick={() => setIndex((index + 1) % reviews.length)}
            >
              <ArrowRight />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

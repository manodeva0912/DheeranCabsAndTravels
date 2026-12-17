"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight, Mountain, MapPin } from "lucide-react";
import { destinations } from "@/config/business";
import { EnquiryLink } from "./EnquiryLink";

const places = destinations.map((place) => ({
  ...place,
  subtitle: place.description,
  category: place.tripType === "Temple Visit" ? "temples" : "hills",
}));

export function DestinationGallery() {
  const [filter, setFilter] = useState("all");
  const visible = places.filter(
    (place) => filter === "all" || place.category === filter,
  );
  return (
    <>
      <div className="destination-toolbar">
        <p>
          <MapPin size={15} /> Great journeys start in Erode.
        </p>
        <div
          className="destination-tabs"
          role="group"
          aria-label="Filter destinations"
        >
          {[
            ["all", "All destinations"],
            ["hills", "Hill escapes"],
            ["temples", "Temple trails"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="destination-grid" aria-live="polite">
        {visible.map((place) => (
          <article key={place.name} className="destination-card">
            <Image
              src={place.image}
              alt={
                place.name === "Palani"
                  ? "Palani temple hill in Tamil Nadu"
                  : `Scenic view of ${place.name}, Tamil Nadu`
              }
              fill
              sizes="(max-width: 600px) 90vw, (max-width: 900px) 45vw, 31vw"
            />
            <span className="destination-kind">
              {place.category === "hills" ? (
                <Mountain size={13} />
              ) : (
                <MapPin size={13} />
              )}
              {place.category === "hills" ? "HILL ESCAPE" : "TEMPLE TRAIL"}
            </span>
            <div className="destination-copy">
              <div>
                <h3>{place.name}</h3>
                <p>{place.subtitle}</p>
              </div>
              <EnquiryLink
                tripType={
                  place.category === "temples" ? "Temple Visit" : "Tour Package"
                }
                destination={place.name}
                className="destination-arrow"
                aria-label={`Request a quote for ${place.name}`}
              >
                <ArrowUpRight size={25} />
              </EnquiryLink>
            </div>
          </article>
        ))}
      </div>
      <div className="destination-bottom">
        <p>
          Travel inspiration, made personal. These are suggested destinations;
          <br className="desktop-break" /> your route, vehicle and quote are
          planned with you.
        </p>
        <EnquiryLink tripType="Tour Package" className="button button-yellow">
          Request a Quote <ArrowUpRight size={17} />
        </EnquiryLink>
      </div>
    </>
  );
}

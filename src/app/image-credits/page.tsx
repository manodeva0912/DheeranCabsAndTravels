import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Image Credits | Dheeran Cab & Travels",
  robots: { index: false, follow: true },
};

const credits = [
  [
    "Ooty",
    "Naveen 1009",
    "https://commons.wikimedia.org/wiki/File:Ooty_lake_01.jpg",
    "CC0 1.0",
  ],
  [
    "Kodaikanal",
    "युकेश",
    "https://commons.wikimedia.org/wiki/File:Kodaikanal-lake.jpg",
    "Public domain",
  ],
  [
    "Valparai",
    "Karthika Manikandan",
    "https://commons.wikimedia.org/wiki/File:Landscape_a_tea_plantation.jpg",
    "CC0 1.0",
  ],
  [
    "Palani",
    "SivRami",
    "https://commons.wikimedia.org/wiki/File:Palani_Hill.JPG",
    "Public domain",
  ],
  [
    "Rameswaram",
    "Prasanth C7",
    "https://commons.wikimedia.org/wiki/File:Rameswaram_Morning.jpg",
    "CC0 1.0",
  ],
  [
    "Yercaud",
    "Jayakanthan Navarathinam",
    "https://unsplash.com/photos/a-scenic-view-of-the-mountains-and-trees-XUau_pmoASw",
    "Unsplash License",
  ],
];

export default function ImageCredits() {
  return (
    <main className="credits-page" id="main-content">
      <Link href="/" className="text-link">
        <ArrowLeft size={16} /> Back to Dheeran Cab & Travels
      </Link>
      <h1>Behind the photographs.</h1>
      <p>
        A little credit to the people whose images bring these journeys to life.
      </p>
      <h2>Destination photography</h2>
      <ul>
        {credits.map(([place, name, href, license]) => (
          <li key={place}>
            <a href={href} target="_blank" rel="noopener noreferrer">
              {place} — {name}
            </a>{" "}
            · {license}
          </li>
        ))}
      </ul>
      <p>
        Destination images illustrate places you could visit. Trips and
        itineraries are customized on enquiry.
      </p>
      <h2>Vehicle imagery</h2>
      <p>
        White Suzuki Dzire model illustration courtesy of{" "}
        <a
          href="https://www.marutisuzuki.com/arena/dzire"
          target="_blank"
          rel="noopener noreferrer"
        >
          Maruti Suzuki India
        </a>
        . Manufacturer copyright and trademarks remain with their owners. The
        model image illustrates the vehicle type; confirm the vehicle for your
        journey with our team.
      </p>
      <h2>Typography</h2>
      <p>
        Montserrat, Inter and Noto Sans Tamil, distributed under the SIL Open
        Font License through{" "}
        <a
          href="https://fonts.google.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Google Fonts
        </a>
        .
      </p>
    </main>
  );
}

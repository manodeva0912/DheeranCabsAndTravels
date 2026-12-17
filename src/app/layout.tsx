import type { Metadata, Viewport } from "next";
import "./globals.css";

const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ||
  (vercelHost ? `https://${vercelHost}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Dheeran Cab & Travels | Cab Service in Erode, Tamil Nadu",
  description:
    "Your journey. Our responsibility. Enquire with Dheeran Cab & Travels in Erode for local cabs, outstation trips, temple visits, corporate travel and holidays.",
  applicationName: "Dheeran Cab & Travels",
  keywords: [
    "Erode cab service",
    "Dheeran Cabs",
    "Erode travels",
    "outstation taxi Erode",
    "temple trips Tamil Nadu",
  ],
  openGraph: {
    title: "Dheeran Cab & Travels — Your Journey. Our Responsibility.",
    description:
      "Local rides, open roads and memorable journeys. Plan your trip from Erode, Tamil Nadu.",
    locale: "en_IN",
    type: "website",
    images: [{ url: "/opengraph-image", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FFD600",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}

/**
 * Public business content. The primary phone is the initial WhatsApp recipient;
 * confirm it with the business before launch and change whatsappNumber if needed.
 * The approved logo is restored unchanged from the GitHub main branch.
 */
export const business = {
  name: "Dheeran Cab & Travels",
  shortName: "Dheeran",
  location: "Erode, Tamil Nadu",
  country: "India",
  primaryPhone: "+91 96293 72947",
  secondaryPhone: "+91 78458 69115",
  primaryPhoneHref: "tel:+919629372947",
  secondaryPhoneHref: "tel:+917845869115",
  whatsappNumber: "919629372947",
  tagline: "Your Journey. Our Responsibility.",
  tamilTagline: "உங்கள் பயணம்... எங்கள் பொறுப்பு...",
  logoPath: "/images/dheeran-logo.webp" as string | null,
  hours: "9:00 AM–6:00 PM IST",
} as const;

export const theme = {
  yellow: "#FFD600",
  black: "#111111",
  white: "#FFFFFF",
  lightGrey: "#F5F5F5",
} as const;

export const tripTypes = [
  "One Way",
  "Round Trip",
] as const;

export type TripType = (typeof tripTypes)[number];

export const services = [
  {
    id: "local",
    title: "Local Trips",
    description:
      "Convenient transportation for your everyday journeys around Erode.",
    tripType: "One Way",
  },
  {
    id: "outstation",
    title: "Outstation Trips",
    description:
      "Travel beyond Erode for personal plans, family visits or business.",
    tripType: "One Way",
  },
  {
    id: "corporate",
    title: "Corporate Trips",
    description:
      "Thoughtful travel arrangements for meetings and business journeys.",
    tripType: "One Way",
  },
  {
    id: "temple",
    title: "Temple Visits",
    description:
      "Make space for a spiritual journey with your family and loved ones.",
    tripType: "One Way",
  },
  {
    id: "marriage",
    title: "Marriage Trips",
    description:
      "Plan travel for weddings, family functions and special occasions.",
    tripType: "One Way",
  },
  {
    id: "tour",
    title: "Tour Packages",
    description:
      "Tell us your plans for a sightseeing itinerary made around you.",
    tripType: "One Way",
  },
  {
    id: "holiday",
    title: "Holiday Trips",
    description:
      "Take a break and plan a memorable escape with family and friends.",
    tripType: "One Way",
  },
] satisfies Array<{
  id: string;
  title: string;
  description: string;
  tripType: TripType;
}>;

export const vehicles = [
  {
    id: "dzire",
    model: "Suzuki Dzire",
    image: "/images/dzire.webp",
    seats: 5,
    airConditioning: null,
    suitability: "Local trips, outstation journeys and special occasions",
    note: "Ask us about vehicle availability, seating and air conditioning for your trip.",
  },
] as const;

export const destinations = [
  {
    name: "Ooty",
    description:
      "Cool hill air, tea gardens and a slower pace in the Nilgiris.",
    tag: "Hills & tea gardens",
    image: "/images/ooty.webp",
    category: "hills",
    tripType: "One Way",
  },
  {
    name: "Kodaikanal",
    description: "Plan a mountain escape around lake views and wooded trails.",
    tag: "Lakes & mountain air",
    image: "/images/kodaikanal.webp",
    category: "hills",
    tripType: "One Way",
  },
  {
    name: "Valparai",
    description:
      "Discover winding hill roads and green tea-covered landscapes.",
    tag: "Tea country",
    image: "/images/valparai.webp",
    category: "hills",
    tripType: "One Way",
  },
  {
    name: "Palani",
    description:
      "Make time for a family temple visit and a meaningful journey.",
    tag: "Spiritual journeys",
    image: "/images/palani.webp",
    category: "temples",
    tripType: "One Way",
  },
  {
    name: "Rameswaram",
    description:
      "Explore a coastal destination known for its spiritual heritage.",
    tag: "Coast & heritage",
    image: "/images/rameswaram.webp",
    category: "temples",
    tripType: "One Way",
  },
  {
    name: "Yercaud",
    description:
      "Take a refreshing break among the hills of the Shevaroy range.",
    tag: "A hill-country escape",
    image: "/images/yercaud.webp",
    category: "hills",
    tripType: "One Way",
  },
] satisfies Array<{
  name: string;
  description: string;
  tag: string;
  image: string;
  category: "hills" | "temples";
  tripType: TripType;
}>;

export const navigation = [
  { label: "Home", href: "#home" },
  { label: "Our Services", href: "#services" },
  { label: "Our Fleet", href: "#fleet" },
  { label: "Tour Packages", href: "#destinations" },
  { label: "About Us", href: "#about" },
  { label: "Contact Us", href: "#contact" },
] as const;

/** Keep hidden until the business supplies genuine, publishable reviews. */
export const customerReviews: Array<{
  id: string;
  name: string;
  text: string;
  source?: string;
}> = [];

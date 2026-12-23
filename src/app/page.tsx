import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CarFront,
  Check,
  Clock3,
  Heart,
  MapPin,
  MessageCircle,
  Mountain,
  Navigation,
  Phone,
  Route,
  Sparkles,
  Sun,
  Users,
  Waypoints,
} from "lucide-react";
import { business, services, vehicles } from "@/config/business";
import { Header, Brand } from "@/components/Header";
import { BookingForm } from "@/components/BookingForm";
import { ContactForm } from "@/components/ContactForm";
import { DestinationGallery } from "@/components/DestinationGallery";
import { EnquiryLink } from "@/components/EnquiryLink";
import { CustomerReviews } from "@/components/CustomerReviews";
import { carTypes, waitingRatePerHour } from "@/config/pricing";
import { formatINR } from "@/lib/fare";

const serviceDetails = [
  {
    icon: Navigation,
    image: "dzire",
    imageClass: "service-car",
    label: "AROUND THE CITY",
  },
  { icon: Route, image: "valparai", label: "BEYOND THE EVERYDAY" },
  {
    icon: BriefcaseBusiness,
    image: "dzire",
    imageClass: "service-car corporate-car",
    label: "TRAVEL FOR WORK",
  },
  { icon: Sparkles, image: "palani", label: "A MEANINGFUL JOURNEY" },
  { icon: Heart, image: "rameswaram", label: "FOR YOUR SPECIAL DAY" },
  { icon: Mountain, image: "ooty", label: "A LITTLE EXPLORATION" },
  { icon: Sun, image: "kodaikanal", label: "MAKE NEW MEMORIES" },
];

export default function Home() {
  return (
    <>
      <Header />
      <main id="main-content">
        <section id="home" className="hero" aria-labelledby="hero-title">
          <div className="hero-road" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
          <div className="container hero-inner">
            <div className="hero-copy">
              <div className="eyebrow">
                <span className="eyebrow-line" /> FROM ERODE. TO EVERYWHERE.
              </div>
              <h1 id="hero-title">
                YOUR JOURNEY.
                <br />
                <span>OUR</span>
                <br />
                RESPONSIBILITY.
              </h1>
              <p className="tamil-tagline" lang="ta">
                {business.tamilTagline}
              </p>
              <p className="hero-description">
                Plan your next journey with Dheeran Cab &amp; Travels — your
                local travel partner in Erode for everyday rides, outstation
                journeys and special occasions.
              </p>
              <div className="hero-actions">
                <EnquiryLink className="button button-dark">
                  Book Your Ride <ArrowUpRight size={18} />
                </EnquiryLink>
                <a
                  className="button button-outline"
                  href={business.primaryPhoneHref}
                >
                  <Phone size={17} /> Call Now
                </a>
              </div>
              <div className="hero-location">
                <span className="status-dot" />
                <span>BASED IN ERODE, TAMIL NADU</span>
              </div>
            </div>
            <div className="hero-visual">
              <span className="hero-word" aria-hidden="true">
                LET’S GO
              </span>
              <div className="car-ground" />
              <Image
                className="hero-car"
                src="/images/dzire.webp"
                alt="White Suzuki Dzire, ready for your next journey"
                width={1146}
                height={698}
                preload
                sizes="(max-width: 700px) 100vw, 60vw"
              />
              <div className="journey-stamp">
                <Navigation size={21} />
                <span>
                  Good journeys.
                  <br />
                  <strong>Great memories.</strong>
                </span>
              </div>
              <span className="hero-car-caption">
                SUZUKI DZIRE <span>—</span> A JOURNEY BEGINS WITH YOU
              </span>
            </div>
            <a
              href="#booking"
              className="hero-scroll"
              aria-label="Scroll to booking form"
            >
              <ArrowDown size={17} />
            </a>
          </div>
        </section>

        <div className="journey-strip">
          <div className="container journey-strip-inner">
            <span>
              <MapPin /> Local & Outstation
            </span>
            <i />
            <span>
              <BriefcaseBusiness /> Business & Leisure
            </span>
            <i />
            <span>
              <Users /> Family & Special Occasions
            </span>
            <i />
            <span>
              <MessageCircle /> Easy WhatsApp Enquiries
            </span>
          </div>
        </div>

        <section
          id="booking"
          className="booking-section"
          aria-labelledby="booking-title"
        >
          <div className="container booking-card">
            <div className="booking-intro">
              <div className="eyebrow">LET’S GET YOU GOING</div>
              <h2 id="booking-title">
                Your next ride,
                <br />
                <span>starts here.</span>
              </h2>
              <p>
                A few details are all we need. Share your plans and we’ll help
                you put the journey together.
              </p>
              <div className="booking-step">
                <span>01</span>
                <p>Tell us your trip details</p>
              </div>
              <div className="booking-step">
                <span>02</span>
                <p>Send your enquiry on WhatsApp</p>
              </div>
              <div className="booking-step">
                <span>03</span>
                <p>Confirm the ride with our team</p>
              </div>
              <div className="booking-help">
                <Phone size={19} />
                <div>
                  <small>Prefer to speak to us?</small>
                  <a href={business.primaryPhoneHref}>
                    {business.primaryPhone}
                  </a>
                </div>
              </div>
            </div>
            <div className="booking-form-wrap">
              <div className="form-heading">
                <CarFront size={23} />
                <h3>Where are we taking you?</h3>
                <span>BOOKING ENQUIRY</span>
              </div>
              <BookingForm />
            </div>
          </div>
        </section>

        <section
          id="services"
          className="section services-section"
          aria-labelledby="services-title"
        >
          <div className="container">
            <div className="section-heading">
              <div>
                <div className="eyebrow">
                  <span className="section-index">01 /</span> A RIDE FOR EVERY
                  REASON
                </div>
                <h2 id="services-title">
                  Life moves.
                  <br />
                  <span>We move with you.</span>
                </h2>
              </div>
              <p>
                From a quick trip across Erode to a long-awaited
                <br className="desktop-break" /> getaway, there’s a journey for
                every plan.
              </p>
            </div>
            <div className="services-grid">
              {services.map((service, index) => {
                const detail = serviceDetails[index];
                const Icon = detail.icon;
                return (
                  <article className="service-card" key={service.id}>
                    <div className={`service-image ${detail.imageClass || ""}`}>
                      <Image
                        src={`/images/${detail.image}.webp`}
                        alt=""
                        fill
                        sizes="(max-width: 600px) 90vw, (max-width: 1000px) 45vw, 23vw"
                      />
                      <span className="service-icon">
                        <Icon size={22} strokeWidth={1.6} />
                      </span>
                    </div>
                    <div className="service-copy">
                      <small>{detail.label}</small>
                      <h3>{service.title}</h3>
                      <p>{service.description}</p>
                      <EnquiryLink
                        tripType={service.tripType} serviceName={service.title}
                        className="text-link"
                        aria-label={`Book ${service.title}`}
                      >
                        Book Now <ArrowUpRight size={17} />
                      </EnquiryLink>
                    </div>
                  </article>
                );
              })}
              <article className="service-custom">
                <Waypoints size={43} strokeWidth={1.3} />
                <div>
                  <h3>
                    Your plans.
                    <br />
                    Your kind of trip.
                  </h3>
                  <p>Have something else in mind? Let’s plan it together.</p>
                </div>
                <a className="text-link" href="#contact">
                  Talk to Us <ArrowUpRight size={18} />
                </a>
              </article>
            </div>
          </div>
        </section>

        <section
          id="fleet"
          className="section fleet-section"
          aria-labelledby="fleet-title"
        >
          <div className="container">
            <div className="section-heading">
              <div>
                <div className="eyebrow">
                  <span className="section-index">02 /</span> MEET YOUR RIDE
                </div>
                <h2 id="fleet-title">
                  Good company.
                  <br />
                  <span>Great journeys.</span>
                </h2>
              </div>
              <p>
                A familiar ride for your everyday plans
                <br className="desktop-break" /> and the roads you haven’t taken
                yet.
              </p>
            </div>
            <div
              className="fleet-rate-options"
              aria-label="Car types and rates"
            >
              {carTypes.map((car) => (
                <EnquiryLink
                  key={car.id}
                  carType={car.id}
                  className="fleet-rate-option"
                >
                  <span className="fleet-rate-icon">
                    <CarFront size={28} strokeWidth={1.6} />
                  </span>
                  <span>
                    <strong>{car.label}</strong>
                    <small>Choose your ride</small>
                  </span>
                  <span className="fleet-rate-price">
                    <strong>{formatINR(car.ratePerKm)}</strong>
                    <small>/ km</small>
                  </span>
                  <ArrowUpRight size={18} />
                </EnquiryLink>
              ))}
              <div className="fleet-waiting-rate">
                <span>WAITING CHARGES</span>
                <strong>
                  {formatINR(waitingRatePerHour)}
                  <small> / hour</small>
                </strong>
              </div>
            </div>
            {vehicles.map((vehicle) => (
              <article className="fleet-card" key={vehicle.id}>
                <div className="fleet-visual">
                  <span className="fleet-bg-word" aria-hidden="true">
                    DZIRE
                  </span>
                  <Image
                    src={vehicle.image}
                    alt="White Suzuki Dzire"
                    width={1146}
                    height={698}
                    sizes="(max-width: 800px) 90vw, 55vw"
                  />
                  <span className="fleet-image-label">
                    VEHICLE IMAGE FOR ILLUSTRATION
                  </span>
                </div>
                <div className="fleet-copy">
                  <span className="pill">OUR FEATURED RIDE</span>
                  <h3>{vehicle.model}</h3>
                  <p>
                    For city errands, the open highway and everything in
                    between. Tell us what your journey needs.
                  </p>
                  <div className="fleet-specs">
                    <div>
                      <Users size={18} />
                      <span>
                        Passengers
                        <strong>{vehicle.seats ?? "Confirm with us"}</strong>
                      </span>
                    </div>
                    <div>
                      <Sun size={18} />
                      <span>
                        Air conditioning
                        <strong>
                          {vehicle.airConditioning ?? "Ask when enquiring"}
                        </strong>
                      </span>
                    </div>
                    <div className="fleet-suitability">
                      <Route size={18} />
                      <span>
                        Made for your plans
                        <strong>{vehicle.suitability}</strong>
                      </span>
                    </div>
                  </div>
                  <EnquiryLink className="button button-dark">
                    Enquire About This Ride <ArrowUpRight size={17} />
                  </EnquiryLink>
                  <small className="fleet-note">
                    Vehicle availability and details confirmed with your quote.
                  </small>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section
          id="destinations"
          className="section destinations-section"
          aria-labelledby="destinations-title"
        >
          <div className="container">
            <div className="section-heading">
              <div>
                <div className="eyebrow">
                  <span className="section-index">03 /</span> TAKE THE SCENIC
                  ROUTE
                </div>
                <h2 id="destinations-title">
                  A little escape.
                  <br />
                  <span>A lasting memory.</span>
                </h2>
              </div>
              <p>
                Hills, heritage and a change of scene.
                <br />
                Where would you like to go next?
              </p>
            </div>
            <DestinationGallery />
          </div>
        </section>

        <section
          id="about"
          className="section about-section"
          aria-labelledby="about-title"
        >
          <div className="container about-layout">
            <div className="about-image">
              <Image
                src="/images/valparai.webp"
                alt="A winding road through the green hills of Valparai"
                fill
                sizes="(max-width: 800px) 90vw, 45vw"
              />
              <div className="about-image-label">
                <MapPin size={17} />
                <span>
                  ROOTED IN ERODE.
                  <br />
                  <strong>READY FOR THE ROAD.</strong>
                </span>
              </div>
            </div>
            <div className="about-copy">
              <div className="eyebrow">
                <span className="section-index">04 /</span> A LITTLE ABOUT US
              </div>
              <h2 id="about-title">
                More than a ride.
                <br />
                <span>A responsibility.</span>
              </h2>
              <p>
                We’re Dheeran Cab & Travels, your local cab and travel partner
                in Erode, Tamil Nadu. We bring everyday journeys, outstation
                plans and special occasions a little closer.
              </p>
              <p>
                Whether it’s a business meeting, a temple visit or a family
                holiday, we believe good travel starts with listening. Share
                your plans with us, and we’ll help you arrange a journey around
                your needs.
              </p>
              <div className="about-values">
                <span>
                  <Check size={16} /> Your plans come first
                </span>
                <span>
                  <Check size={16} /> Personal travel assistance
                </span>
                <span>
                  <Check size={16} /> Thoughtful journey planning
                </span>
                <span>
                  <Check size={16} /> Clear, direct communication
                </span>
              </div>
              <div className="about-signoff">
                <span className="signature">Dheeran</span>
                <span>
                  YOUR JOURNEY.
                  <br />
                  OUR RESPONSIBILITY.
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="cta-band">
          <div className="container cta-inner">
            <div>
              <span>THE ROAD IS CALLING.</span>
              <h2>Let’s make a plan.</h2>
            </div>
            <EnquiryLink className="button button-dark">
              Book Your Next Journey <ArrowUpRight size={19} />
            </EnquiryLink>
          </div>
        </section>

        <section
          id="contact"
          className="section contact-section"
          aria-labelledby="contact-title"
        >
          <div className="container">
            <div className="section-heading">
              <div>
                <div className="eyebrow">
                  <span className="section-index">05 /</span> WE’RE A CALL AWAY
                </div>
                <h2 id="contact-title">
                  Let’s talk
                  <br />
                  <span>about your journey.</span>
                </h2>
              </div>
              <p>
                A quick question or a complete travel plan?
                <br />
                We’d love to hear from you.
              </p>
            </div>
            <div className="contact-grid">
              <div className="contact-details">
                <a className="contact-phone" href={business.primaryPhoneHref}>
                  <span className="contact-icon">
                    <Phone size={21} />
                  </span>
                  <span>
                    <small>GIVE US A CALL</small>
                    <strong>{business.primaryPhone}</strong>
                  </span>
                  <ArrowUpRight size={19} />
                </a>
                <a
                  className="contact-phone alternate"
                  href={business.secondaryPhoneHref}
                >
                  <span className="contact-icon">
                    <Phone size={21} />
                  </span>
                  <span>
                    <small>ALTERNATE NUMBER</small>
                    <strong>{business.secondaryPhone}</strong>
                  </span>
                  <ArrowUpRight size={19} />
                </a>
                <div className="contact-location">
                  <Clock3 size={21} aria-hidden="true" />
                  <div>
                    <strong>Business hours</strong>
                    <p>{business.hours}</p>
                  </div>
                </div>
                <div className="contact-location">
                  <MapPin size={21} />
                  <div>
                    <strong>Erode, Tamil Nadu</strong>
                    <p>Local roots. Journeys across the map.</p>
                    <a
                      href="https://www.google.com/maps/search/?api=1&query=Erode%2C%20Tamil%20Nadu"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-link"
                    >
                      Explore Erode on Maps <ArrowUpRight size={16} />
                    </a>
                  </div>
                </div>
                <a
                  href={`https://wa.me/${business.whatsappNumber}?text=${encodeURIComponent("Hello Dheeran Cab & Travels! I would like to enquire about a journey.")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-whatsapp"
                >
                  <MessageCircle size={19} /> Let’s Chat on WhatsApp{" "}
                  <ArrowUpRight size={17} />
                </a>
              </div>
              <div className="contact-form-card">
                <h3>What’s on your mind?</h3>
                <p>Share a little about your plans.</p>
                <ContactForm />
              </div>
            </div>
            <div className="map-wrap">
              <iframe
                title="Map of Erode, Tamil Nadu — city area, not an office location"
                src="https://maps.google.com/maps?q=Erode%2C%20Tamil%20Nadu&t=&z=12&ie=UTF8&iwloc=&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
              <div className="map-label">
                <MapPin size={19} />
                <span>
                  OUR HOME CITY<strong>Erode, Tamil Nadu</strong>
                </span>
              </div>
            </div>
            <p className="map-note">
              Map shows Erode city. Contact us for pickup arrangements.
            </p>
          </div>
        </section>
        <CustomerReviews />
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-top">
            <div className="footer-brand">
              <Brand light />
              <p>
                Your local travel partner,
                <br />
                for wherever life takes you.
              </p>
              <p className="footer-tamil" lang="ta">
                {business.tamilTagline}
              </p>
            </div>
            <div className="footer-links">
              <h3>EXPLORE</h3>
              <a href="#home">Home</a>
              <a href="#fleet">Our Fleet</a>
              <a href="#destinations">Tour Packages</a>
              <a href="#about">About Us</a>
              <a href="#contact">Contact Us</a>
              <a href="#reviews">Customer Reviews</a>
            </div>
            <div className="footer-links">
              <h3>OUR SERVICES</h3>
              {services.map((service) => (
                <EnquiryLink key={service.id} tripType={service.tripType} serviceName={service.title}>
                  {service.title}
                </EnquiryLink>
              ))}
            </div>
            <div className="footer-contact">
              <h3>LET’S GET YOU GOING</h3>
              <a href={business.primaryPhoneHref}>
                {business.primaryPhone} <ArrowUpRight size={17} />
              </a>
              <a href={business.secondaryPhoneHref}>
                {business.secondaryPhone} <ArrowUpRight size={17} />
              </a>
              <span>
                <MapPin size={15} /> Erode, Tamil Nadu, India
              </span>
              <span>
                <Clock3 size={15} aria-hidden="true" /> {business.hours}
              </span>
              <EnquiryLink className="footer-book">
                Book Your Ride <ArrowRight size={17} />
              </EnquiryLink>
            </div>
          </div>
          <div className="footer-bottom">
            <p>
              © {new Date().getFullYear()} Dheeran Cab & Travels. All rights
              reserved.
            </p>
            <Link href="/image-credits" className="credits-link">
              Image credits
            </Link>
            <a href="#home">
              BACK TO TOP <ArrowUpRight size={13} />
            </a>
          </div>
        </div>
      </footer>
      <a
        className="floating-whatsapp"
        href={`https://wa.me/${business.whatsappNumber}?text=${encodeURIComponent("Hello Dheeran Cab & Travels! I would like to enquire about a ride.")}`}
        aria-label="Enquire on WhatsApp"
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle size={27} />
        <span className="whatsapp-tooltip">Let’s plan your ride</span>
      </a>
      <div className="mobile-actions">
        <a href={business.primaryPhoneHref}>
          <Phone size={18} /> Call Now
        </a>
        <EnquiryLink>
          <CarFront size={19} /> Book Now <ArrowUpRight size={17} />
        </EnquiryLink>
      </div>
    </>
  );
}

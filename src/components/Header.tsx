"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowUpRight, MapPin, Menu, Phone, X } from "lucide-react";
import { business, navigation } from "@/config/business";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <a
      href="#home"
      className={`brand ${light ? "brand-light" : ""}`}
      aria-label="Dheeran Cab & Travels home"
    >
      {business.logoPath ? (
        <Image
          src={business.logoPath}
          alt="Dheeran Cab & Travels"
          width={64}
          height={64}
          unoptimized
        />
      ) : (
        <span className="brand-type">
          <span>
            DHEERAN<span className="brand-period">.</span>
          </span>
          <small>CAB & TRAVELS</small>
        </span>
      )}
    </a>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, []);
  return (
    <>
      <div className="utility-bar">
        <div className="container utility-inner">
          <span>
            <MapPin size={13} /> YOUR LOCAL TRAVEL PARTNER IN ERODE
          </span>
          <a href="tel:+919629372947">
            <Phone size={13} /> +91 96293 72947
          </a>
        </div>
      </div>
      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav
            id="main-navigation"
            aria-label="Main navigation"
            className={open ? "main-nav is-open" : "main-nav"}
          >
            {navigation.map(({ label, href }) => (
              <a href={href} key={href} onClick={() => setOpen(false)}>
                {label}
              </a>
            ))}
            <a
              className="button button-dark nav-book"
              href="#booking"
              onClick={() => setOpen(false)}
            >
              Book Now <ArrowUpRight size={16} />
            </a>
          </nav>
          <button
            ref={toggle}
            type="button"
            className="menu-toggle"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            aria-controls="main-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
    </>
  );
}

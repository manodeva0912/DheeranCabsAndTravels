"use client";

import type { AnchorHTMLAttributes } from "react";
import type { CarTypeId } from "@/config/pricing";
import type { TripType } from "@/config/business";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  tripType?: TripType;
  serviceName?: string;
  destination?: string;
  carType?: CarTypeId;
};

export function EnquiryLink({
  tripType,
  serviceName,
  destination,
  carType,
  children,
  onClick,
  ...props
}: Props) {
  return (
    <a
      {...props}
      href="#booking"
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && (tripType || serviceName || destination || carType)) {
          window.dispatchEvent(
            new CustomEvent("select-trip", {
              detail: { tripType, serviceName, destination, carType },
            }),
          );
        }
      }}
    >
      {children}
    </a>
  );
}

"use client";

import type { AnchorHTMLAttributes } from "react";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  tripType?: string;
  destination?: string;
};

export function EnquiryLink({
  tripType,
  destination,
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
        if (!event.defaultPrevented && (tripType || destination)) {
          window.dispatchEvent(
            new CustomEvent("select-trip", {
              detail: { tripType, destination },
            }),
          );
        }
      }}
    >
      {children}
    </a>
  );
}

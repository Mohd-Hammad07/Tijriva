"use client";

import React from "react";

interface TijrivaLogoMarkProps {
  size?: number;
  className?: string;
}

/**
 * Official TIJRIVA 6-pill geometric mark matching public/brand/tijriva-logo.svg.
 */
export function TijrivaLogoMark({
  size = 32,
  className = "",
}: TijrivaLogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`logo-mark shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect
        className="logo-pill p1"
        x="18"
        y="8"
        width="38"
        height="9"
        rx="4.5"
        fill="#7C5CFA"
      />
      <rect
        className="logo-pill p2"
        x="8"
        y="21"
        width="21"
        height="9"
        rx="4.5"
        fill="#4B83F2"
      />
      <rect
        className="logo-pill p3"
        x="33"
        y="21"
        width="23"
        height="9"
        rx="4.5"
        fill="#6342E8"
      />
      <rect
        className="logo-pill p4"
        x="8"
        y="34"
        width="25"
        height="9"
        rx="4.5"
        fill="#14B8A6"
      />
      <rect
        className="logo-pill p5"
        x="37"
        y="34"
        width="15"
        height="9"
        rx="4.5"
        fill="#3B9AE8"
      />
      <rect
        className="logo-pill p6"
        x="8"
        y="47"
        width="21"
        height="9"
        rx="4.5"
        fill="#2DD4BF"
      />
    </svg>
  );
}

import React from 'react';

interface EmmELogoProps {
  size?: number;
}

export const EmmELogo: React.FC<EmmELogoProps> = ({ size = 26 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="2" y="2" width="32" height="32" rx="9" fill="url(#emme_grad)" />
    <rect
      x="6.5"
      y="6.5"
      width="23"
      height="23"
      rx="5.5"
      stroke="rgba(255,255,255,0.28)"
      strokeWidth="1.2"
    />
    <path
      d="M18 10.5V20.5M18 20.5L13.75 16.25M18 20.5L22.25 16.25"
      stroke="#ffffff"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M11.5 24.5H24.5"
      stroke="#ffffff"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
    <defs>
      <linearGradient id="emme_grad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
        <stop stopColor="#0D9488" />
        <stop offset="1" stopColor="#0EA5E9" />
      </linearGradient>
    </defs>
  </svg>
);

import React from 'react';

interface TrebleClefIconProps {
  className?: string;
}

/**
 * Calligraphic inline SVG Treble Clef (Sol Anahtarı) paths in a 64×128 coordinate space.
 * Staff line alignment reference (span = 56 units, 14 units between lines):
 *   Line 5 (F5): y = 34
 *   Line 4 (D5): y = 48
 *   Line 3 (B4): y = 62
 *   Line 2 (G4 / Sol spiral center): y = 76
 *   Line 1 (E4): y = 90
 */
export const TrebleClefStaffGlyph: React.FC<{
  color?: string;
  opacity?: number;
}> = ({ color = 'currentColor', opacity = 1 }) => (
  <g color={color} opacity={opacity} aria-hidden="true">
    {/* Primary continuous calligraphic G-clef spine, upper teardrop & Sol spiral */}
    <path
      d="M 23.5 111.5
         C 23.5 118.5, 34 120.5, 36.5 112
         C 38.5 105, 36.5 92, 35 76
         C 33.5 56, 31 32, 33 16
         C 34 9.5, 38.5 8.5, 41 13.5
         C 44 19.5, 41 29.5, 32.5 39.5
         C 22 52, 13.5 64, 14 77.5
         C 14.5 89.5, 24.5 95, 35.5 93.5
         C 46.5 92, 52.5 83, 50.5 73
         C 48.5 63.5, 39.5 59.5, 31.5 63.5
         C 24.5 67, 23 76.5, 28.5 81.5
         C 32 84.5, 37 83.5, 38.5 79.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="4.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Subtle calligraphic weight swell on the sweeping outer belly */}
    <path
      d="M 41 13.5
         C 44 19.5, 41 29.5, 32.5 39.5
         C 22 52, 13.5 64, 14 77.5
         C 14.5 89.5, 24.5 95, 35.5 93.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="5.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Bottom decorative finial dot */}
    <circle cx="23.5" cy="111.5" r="4.4" fill="currentColor" />
  </g>
);

/**
 * Standalone inline SVG Sol Anahtarı icon for navigation bars, headers, and celebration badges.
 */
export const TrebleClefIcon: React.FC<TrebleClefIconProps> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 64 128"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <TrebleClefStaffGlyph />
  </svg>
);

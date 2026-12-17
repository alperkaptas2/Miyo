import React from 'react';
import { MetronomeSubdivision } from '../audio/MetronomeEngine';

/**
 * Clean minimal Metronome silhouette icon for MİYO's bottom navigation bar.
 */
export const MetronomeNavIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.85"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M5.5 20.5h13L15.2 4.8A1.8 1.8 0 0 0 13.45 3.5h-2.9a1.8 1.8 0 0 0-1.75 1.3L5.5 20.5Z" />
    <path d="M8.5 16h7" />
    <path d="M12 16 17.5 6.5" />
    <circle cx="15.7" cy="9.6" r="1.3" fill="currentColor" stroke="none" />
  </svg>
);

/**
 * Crisp engraved musical subdivision icons (quarter, eighths, triplet, sixteenths, swing).
 */
export const SubdivisionIcon: React.FC<{
  subdivision: MetronomeSubdivision;
  className?: string;
}> = ({ subdivision, className = 'w-6 h-6' }) => {
  if (subdivision === 'quarter') {
    return (
      <svg viewBox="0 0 28 28" fill="currentColor" className={className} aria-hidden="true">
        <ellipse cx="12" cy="21" rx="4.2" ry="3.1" transform="rotate(-18 12 21)" />
        <rect x="14.7" y="5.5" width="1.9" height="15.2" rx="0.9" />
      </svg>
    );
  }

  if (subdivision === 'eighth') {
    return (
      <svg viewBox="0 0 28 28" fill="currentColor" className={className} aria-hidden="true">
        <ellipse cx="7.6" cy="21.2" rx="3.4" ry="2.5" transform="rotate(-18 7.6 21.2)" />
        <ellipse cx="19.2" cy="21.2" rx="3.4" ry="2.5" transform="rotate(-18 19.2 21.2)" />
        <rect x="9.7" y="7" width="1.7" height="14" rx="0.8" />
        <rect x="21.3" y="7" width="1.7" height="14" rx="0.8" />
        <rect x="9.7" y="6.2" width="13.3" height="2.9" rx="0.9" />
      </svg>
    );
  }

  if (subdivision === 'triplet') {
    return (
      <svg viewBox="0 0 32 28" fill="currentColor" className={className} aria-hidden="true">
        <text
          x="16.5"
          y="7.4"
          textAnchor="middle"
          fontSize="7.4"
          fontWeight="700"
          fontFamily="var(--font-mono), monospace"
        >
          3
        </text>
        <ellipse cx="6.2" cy="22" rx="2.9" ry="2.2" transform="rotate(-18 6.2 22)" />
        <ellipse cx="15.2" cy="22" rx="2.9" ry="2.2" transform="rotate(-18 15.2 22)" />
        <ellipse cx="24.2" cy="22" rx="2.9" ry="2.2" transform="rotate(-18 24.2 22)" />
        <rect x="7.9" y="10.2" width="1.5" height="11.5" rx="0.7" />
        <rect x="16.9" y="10.2" width="1.5" height="11.5" rx="0.7" />
        <rect x="25.9" y="10.2" width="1.5" height="11.5" rx="0.7" />
        <rect x="7.9" y="9.8" width="19.5" height="2.4" rx="0.7" />
      </svg>
    );
  }

  if (subdivision === 'sixteenth') {
    return (
      <svg viewBox="0 0 34 28" fill="currentColor" className={className} aria-hidden="true">
        {[5.2, 12.4, 19.6, 26.8].map((cx) => (
          <React.Fragment key={cx}>
            <ellipse cx={cx} cy="21.8" rx="2.6" ry="2" transform={`rotate(-18 ${cx} 21.8)`} />
            <rect x={cx + 1.5} y="7.5" width="1.4" height="14" rx="0.6" />
          </React.Fragment>
        ))}
        <rect x="6.7" y="6.8" width="23" height="2.2" rx="0.6" />
        <rect x="6.7" y="10.6" width="23" height="2.2" rx="0.6" />
      </svg>
    );
  }

  // 'swing' (dotted eighth + sixteenth feel)
  return (
    <svg viewBox="0 0 30 28" fill="currentColor" className={className} aria-hidden="true">
      <ellipse cx="7.4" cy="21.4" rx="3.2" ry="2.4" transform="rotate(-18 7.4 21.4)" />
      <circle cx="13.2" cy="21.5" r="1.35" />
      <ellipse cx="21" cy="21.4" rx="3.2" ry="2.4" transform="rotate(-18 21 21.4)" />
      <rect x="9.3" y="7" width="1.6" height="14" rx="0.7" />
      <rect x="22.9" y="7" width="1.6" height="14" rx="0.7" />
      <rect x="9.3" y="6.4" width="15.2" height="2.5" rx="0.7" />
      <rect x="18.2" y="10.4" width="6.3" height="2.3" rx="0.6" />
    </svg>
  );
};

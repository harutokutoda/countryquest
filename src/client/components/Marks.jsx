import React from 'react';

/** Small compass mark used as the logo. */
export function CompassMark({ size = 22 }) {
  return (
    <svg className="compass-mark" width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5" />
      <path d="M12 3.5l3 8.5h-6z" fill="var(--ink-accent, var(--accent))" />
      <path d="M12 20.5l-3-8.5h6z" fill="currentColor" opacity="0.35" />
      <circle cx="12" cy="12" r="1.3" fill="var(--bg)" />
    </svg>
  );
}

/** Needle that points along the real bearing (0 = north), not just one of 8 arrows. */
export function Needle({ bearing, label }) {
  return (
    <svg className="needle" width="26" height="26" viewBox="0 0 24 24" role="img" aria-label={`Direction: ${label}`}>
      <title>{label}</title>
      <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <g style={{ transformOrigin: '12px 12px', transform: `rotate(${bearing}deg)` }}>
        <path d="M12 3.2l3.2 9.3L12 10.9 8.8 12.5z" fill="currentColor" />
        <path d="M12 20.8l-2-5.6 2 1 2-1z" fill="currentColor" opacity="0.3" />
      </g>
    </svg>
  );
}

export function formatDate(dayIndex) {
  return new Date(dayIndex * 86400000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

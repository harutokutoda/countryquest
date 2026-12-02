import React from 'react';
import { CompassMark, formatDate } from './Marks.jsx';

export default function Header({ number, dayIndex, used, max, guesses, onStats }) {
  return (
    <header className="header">
      <div className="header-row">
        <h1 className="wordmark"><CompassMark size={24} /><span>CountryQuest</span></h1>
        <button className="icon-btn" onClick={onStats} aria-label="Statistics">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M5 20V10M12 20V4M19 20v-7" />
          </svg>
        </button>
      </div>
      <div className="header-row sub">
        <span className="mono muted">{formatDate(dayIndex)}</span>
        <div className="pips" role="img" aria-label={`${used} of ${max} guesses used`}>
          {Array.from({ length: max }, (_, i) => {
            const g = guesses[i];
            return <span key={i} className={`pip ${g ? (g.correct ? 'win' : 'used') : ''}`} />;
          })}
        </div>
      </div>
    </header>
  );
}

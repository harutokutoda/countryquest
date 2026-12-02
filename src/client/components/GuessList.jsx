import React from 'react';
import { formatKm } from '../../shared/engine.js';
import { Needle } from './Marks.jsx';

export default function GuessList({ guesses, max }) {
  if (guesses.length === 0) {
    return (
      <section className="empty" aria-label="Guesses">
        <p className="muted">No guesses yet. Pick any country to get distance and direction clues.</p>
      </section>
    );
  }
  return (
    <section aria-label="Guesses">
      <ol className="guesses">
        {guesses.map((g, i) => (
          <li key={g.code} className={`guess ${g.correct ? 'correct' : g.proximity}`}>
            <span className="g-n">{i + 1}</span>
            <span className="g-name"><span aria-hidden="true">{g.flag}</span> {g.name}</span>
            {g.correct ? (
              <span className="g-fb"><strong>Correct!</strong></span>
            ) : (
              <span className="g-fb">
                <span className="g-dist mono">{formatKm(g.distanceKm)}</span>
                <Needle bearing={g.bearing} label={g.compass} />
                <span className={`tag ${g.proximity}`}>{g.proximityLabel}</span>
              </span>
            )}
          </li>
        ))}
        {Array.from({ length: Math.max(0, max - guesses.length) }, (_, i) => (
          <li key={`e${i}`} className="guess blank" aria-hidden="true"><span className="g-n">{guesses.length + i + 1}</span></li>
        ))}
      </ol>
      <p className="muted small">The arrow points from your guess toward the answer. Distances are measured between capital cities.</p>
    </section>
  );
}

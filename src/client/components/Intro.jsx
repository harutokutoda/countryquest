import React from 'react';
import { CompassMark, Needle, formatDate } from './Marks.jsx';

export default function Intro({ number, dayIndex, stats, onPlay, onStats }) {
  return (
    <section className="intro" aria-label="Start">
      <div className="intro-top">
        <CompassMark size={56} />
        <h1 className="intro-title">CountryQuest</h1>
        <p className="mono muted intro-date">{formatDate(dayIndex)}</p>
      </div>
      <p className="intro-line">Name the mystery country in six guesses. Every miss shows how far its capital is and which way to head, then opens a clue.</p>
      <div className="intro-example" aria-label="Example of guess feedback">
        <span className="ex-label">Example</span>
        <div className="guess far ex-row">
          <span className="g-name"><span aria-hidden="true">🇯🇵</span> Japan</span>
          <span className="g-fb">
            <span className="g-dist mono">9,585 km</span>
            <Needle bearing={315} label="NW" />
            <span className="tag far">Far</span>
          </span>
        </div>
      </div>
      {stats.played > 0 && (
        <button className="intro-stats" onClick={onStats} aria-label="Open statistics">
          <span><b className="mono">{stats.played}</b> played</span>
          <span><b className="mono">{stats.winPct}%</b> won</span>
          <span><b className="mono">{stats.currentStreak}</b> streak</span>
        </button>
      )}
      <button className="btn primary block lg" onClick={onPlay} autoFocus>Play</button>
    </section>
  );
}

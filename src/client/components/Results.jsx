import React, { useEffect, useState } from 'react';
import { buildShareText, formatPuzzleNumber } from '../../shared/engine.js';
import { copyText } from '../copy.js';

function useCountdown(ms) {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    const end = Date.now() + ms;
    const t = setInterval(() => setLeft(Math.max(0, end - Date.now())), 1000);
    return () => clearInterval(t);
  }, [ms]);
  const s = Math.floor(left / 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export default function Results({ state, postUrl, onClose, onStats }) {
  const won = state.status === 'won';
  const a = state.answer;
  const shareText = buildShareText(state.puzzleNumber, state.guesses, state.status, postUrl);
  const [copied, setCopied] = useState('idle'); // idle | ok | manual
  const countdown = useCountdown(state.msUntilNext);

  async function share() {
    const ok = await copyText(shareText);
    setCopied(ok ? 'ok' : 'manual');
    if (ok) setTimeout(() => setCopied('idle'), 2500);
  }

  return (
    <section className={`card results ${won ? 'won' : 'lost'}`} aria-label="Result">
      <button className="icon-btn close" onClick={onClose} aria-label="Hide result">✕</button>
      <p className="res-flag" aria-hidden="true">{a.flag}</p>
      <h2 className="res-title">{won ? `Solved in ${state.guesses.length} of ${state.maxGuesses}` : 'Not this time'}</h2>
      <p className="res-sub">
        {won ? 'The country was' : 'Today’s country was'} <strong>{a.name}</strong>, capital {a.capital}
      </p>

      <div className="res-stats" aria-label="Your statistics">
        <span><b className="mono">{state.stats.played}</b>played</span>
        <span><b className="mono">{state.stats.winPct}%</b>won</span>
        <span><b className="mono">{state.stats.currentStreak}</b>streak</span>
        <span><b className="mono">{state.stats.maxStreak}</b>best</span>
      </div>

      <h3 className="card-title">Did you know?</h3>
      <ul className="facts">
        {a.facts.filter((f) => !f.startsWith('Its capital')).slice(0, 4).map((f) => <li key={f}>{f}</li>)}
      </ul>

      <pre className="share-preview" aria-label="Share preview">{shareText}</pre>
      <div className="btn-row">
        <button className="btn primary" onClick={share}>{copied === 'ok' ? 'Copied ✓' : 'Share result'}</button>
        <button className="btn" onClick={onStats}>Stats</button>
      </div>
      {copied === 'manual' && (
        <div className="manual">
          <p className="muted small">Couldn’t access the clipboard. Select and copy:</p>
          <textarea readOnly rows={3} value={shareText} onFocus={(e) => e.target.select()} aria-label="Result text to copy" />
        </div>
      )}
      <p className="muted small center-text">Next puzzle in <span className="mono">{countdown}</span> (CountryQuest #{formatPuzzleNumber(state.puzzleNumber + 1)})</p>
    </section>
  );
}

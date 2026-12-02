import React, { useEffect } from 'react';

export default function StatsModal({ stats, onClose, todayAttempts }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const max = Math.max(1, ...stats.distribution);
  return (
    <div className="overlay" onClick={onClose} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-label="Statistics" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 className="card-title big">Statistics</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {stats.played === 0 ? (
          <p className="muted">No games finished yet. Complete today’s puzzle to start your stats.</p>
        ) : null}
        <div className="stat-grid">
          <Stat n={stats.played} label="Played" />
          <Stat n={`${stats.winPct}%`} label="Win rate" />
          <Stat n={stats.currentStreak} label="Streak" />
          <Stat n={stats.maxStreak} label="Best streak" />
        </div>
        <h3 className="card-title">Guess distribution</h3>
        <ul className="dist">
          {stats.distribution.map((n, i) => (
            <li key={i}>
              <span className="dist-n">{i + 1}</span>
              <span className="bar-wrap">
                <span className={`bar ${todayAttempts === i + 1 ? 'today' : ''}`} style={{ width: `${Math.max(n ? 8 : 2, (n / max) * 100)}%` }}>
                  {n > 0 ? n : ''}
                </span>
              </span>
              {n === 0 && <span className="muted small zero">0</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
function Stat({ n, label }) {
  return (
    <div className="stat">
      <div className="stat-n">{n}</div>
      <div className="stat-l">{label}</div>
    </div>
  );
}

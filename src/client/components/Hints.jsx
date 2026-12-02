import React, { useState } from 'react';

export default function Hints({ hints, total }) {
  const [open, setOpen] = useState(false);
  const latest = hints[hints.length - 1];
  return (
    <section className="card hints-card" aria-label="Hints">
      <button type="button" className="hints-toggle" aria-expanded={open} aria-controls="hints-list" onClick={() => setOpen((o) => !o)}>
        <span className="card-title hints-title">Hints <span className="muted">{hints.length}/{total}</span></span>
        <span className="hints-chev"><span className="hints-cta">{open ? 'Click to collapse' : 'Click to expand'}</span> <span aria-hidden="true">{open ? '▴' : '▾'}</span></span>
      </button>
      {!open && latest && (
        <p className="hints-latest"><strong>{latest.title}:</strong> {latest.text}</p>
      )}
      {open && (
        <ul className="hints" id="hints-list">
          {hints.map((h, i) => (
            <li key={h.id} className="hint">
              <span className="hint-n">{i + 1}</span>
              <span><strong>{h.title}:</strong> {h.text}</span>
            </li>
          ))}
          {hints.length < total && (
            <li className="hint locked" aria-label="Next hint locked">
              <span className="hint-n">{hints.length + 1}</span>
              <span className="muted">Next hint unlocks after a wrong guess</span>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

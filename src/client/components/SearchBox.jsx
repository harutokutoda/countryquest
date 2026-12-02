import React, { forwardRef, useEffect, useId, useMemo, useState } from 'react';
import { searchCountries } from '../../shared/engine.js';

const SearchBox = forwardRef(function SearchBox({ countries, guessed, disabled, busy, onSubmit, message, onClearMessage }, ref) {
  const [value, setValue] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const guessedSet = useMemo(() => new Set(guessed), [guessed]);
  const results = useMemo(
    () => searchCountries(value, countries, 20).filter((c) => !guessedSet.has(c.code)).slice(0, 6),
    [value, countries, guessedSet],
  );
  useEffect(() => { setActive(-1); }, [value]);

  async function go(text) {
    const ok = await onSubmit(text);
    if (ok) { setValue(''); setOpen(false); }
  }
  function handleSubmit(e) {
    e.preventDefault();
    if (active >= 0 && results[active]) return go(results[active].name);
    if (!value.trim()) return undefined;
    // If the text isn't an exact name/alt but exactly one suggestion exists, use it.
    return go(value);
  }
  function onKeyDown(e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(results.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
    else if (e.key === 'Escape') setOpen(false);
  }

  return (
    <form className="search" onSubmit={handleSubmit} autoComplete="off">
      <div className="search-row">
        <div className="combo">
          <input
            ref={ref}
            className="input"
            type="text"
            inputMode="search"
            enterKeyHint="go"
            placeholder="Type a country…"
            value={value}
            disabled={disabled}
            maxLength={60}
            role="combobox"
            aria-expanded={open && results.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
            aria-label="Country name"
            autoCapitalize="words"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => { setValue(e.target.value); setOpen(true); if (message) onClearMessage(); }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
            onKeyDown={onKeyDown}
          />
          {open && value.trim() && (
            <ul className="suggest" id={listId} role="listbox">
              {results.length === 0 && <li className="suggest-empty muted">No matching country</li>}
              {results.map((c, i) => (
                <li
                  key={c.code}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  className={i === active ? 'active' : ''}
                  onMouseDown={(e) => { e.preventDefault(); go(c.name); }}
                >
                  <span aria-hidden="true">{c.flag}</span> {c.name}
                </li>
              ))}
            </ul>
          )}
        </div>
        <button className="btn primary" type="submit" disabled={disabled || !value.trim()}>
          {busy ? '…' : 'Guess'}
        </button>
      </div>
      <p className={`msg ${message?.kind || ''}`} role={message?.kind === 'error' ? 'alert' : 'status'} aria-live="polite">
        {message?.text || ' '}
      </p>
    </form>
  );
});
export default SearchBox;

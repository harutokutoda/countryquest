import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { showLoginPrompt } from '@devvit/web/client';
import { fetchInit, fetchState, sendGuess } from './api.js';
import { buildNameIndex, resolveGuess } from '../shared/engine.js';
import Header from './components/Header.jsx';
import Hints from './components/Hints.jsx';
import SearchBox from './components/SearchBox.jsx';
import GuessList from './components/GuessList.jsx';
import Results from './components/Results.jsx';
import StatsModal from './components/StatsModal.jsx';
import Intro from './components/Intro.jsx';

export default function App() {
  const [phase, setPhase] = useState('loading'); // loading | error | ready
  const [loadError, setLoadError] = useState('');
  const [countries, setCountries] = useState([]);
  const [loggedIn, setLoggedIn] = useState(true);
  const [state, setState] = useState(null);
  const [postUrl, setPostUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { kind: 'error'|'info', text }
  const [showStats, setShowStats] = useState(false);
  const [showResults, setShowResults] = useState(true);
  const [started, setStarted] = useState(false);
  const inputRef = useRef(null);

  const load = useCallback(async () => {
    setPhase('loading');
    const res = await fetchInit();
    if (!res.ok) { setLoadError(res.error); setPhase('error'); return; }
    setCountries(res.countries);
    setLoggedIn(res.loggedIn);
    setState(res.state);
    setPostUrl(res.postUrl || '');
    setShowResults(true);
    setPhase('ready');
  }, []);
  useEffect(() => { load(); }, [load]);

  const refresh = useCallback(async () => {
    const res = await fetchState();
    if (res.ok) { setState(res.state); setLoggedIn(res.loggedIn); setShowResults(true); setMessage(null); }
  }, []);

  // UTC rollover: fetch the new puzzle the moment the day changes (and when the tab wakes up).
  useEffect(() => {
    if (!state) return undefined;
    const t = setTimeout(refresh, Math.max(1000, state.msUntilNext + 1500));
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', onVis); };
  }, [state?.dayIndex, state?.msUntilNext, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const nameIndex = useMemo(() => buildNameIndex(countries), [countries]);
  const codeSet = useMemo(() => new Set(countries.map((c) => c.code)), [countries]);

  const submit = useCallback(async (text) => {
    if (busy || !state || state.status !== 'playing') return false;
    if (!loggedIn) { showLoginPrompt(); return false; }
    const code = resolveGuess(text, nameIndex, codeSet);
    if (!code) { setMessage({ kind: 'error', text: `“${text.trim().slice(0, 40)}” isn’t a country we recognise.` }); return false; }
    if (state.guesses.some((g) => g.code === code)) {
      const name = countries.find((c) => c.code === code)?.name ?? 'that country';
      setMessage({ kind: 'error', text: `You already guessed ${name}.` });
      return false;
    }
    setBusy(true); setMessage(null);
    const res = await sendGuess(text, state.dayIndex);
    setBusy(false);
    if (!res.ok) {
      if (res.code === 'new-day') { setMessage({ kind: 'info', text: res.error }); await load(); return false; }
      if (res.code === 'login') showLoginPrompt();
      setMessage({ kind: 'error', text: res.error });
      return false;
    }
    setState(res.state);
    setShowResults(true);
    return true;
  }, [busy, state, loggedIn, nameIndex, codeSet, countries, load]);

  if (phase === 'loading') {
    return (
      <main className="app center" aria-busy="true">
        <div className="spinner" role="status" aria-label="Loading" />
        <p className="muted">Loading today’s puzzle…</p>
      </main>
    );
  }
  if (phase === 'error') {
    return (
      <main className="app center">
        <p className="title-lg">🌍 CountryQuest</p>
        <p className="error-text" role="alert">{loadError}</p>
        <button className="btn primary" onClick={load}>Try again</button>
      </main>
    );
  }

  const playing = state.status === 'playing';
  const attemptsUsed = state.guesses.length;

  if (playing && attemptsUsed === 0 && !started) {
    return (
      <main className="app">
        <Intro
          number={state.puzzleNumber}
          dayIndex={state.dayIndex}
          stats={state.stats}
          onPlay={() => setStarted(true)}
          onStats={() => setShowStats(true)}
        />
        {showStats && <StatsModal stats={state.stats} onClose={() => setShowStats(false)} todayAttempts={null} />}
      </main>
    );
  }

  return (
    <main className="app">
      <Header
        number={state.puzzleNumber}
        dayIndex={state.dayIndex}
        used={attemptsUsed}
        max={state.maxGuesses}
        guesses={state.guesses}
        onStats={() => setShowStats(true)}
      />

      {!loggedIn && (
        <div className="notice" role="note">
          You’re not logged in. <button className="link" onClick={() => showLoginPrompt()}>Log in</button> to play and save your stats.
        </div>
      )}

      {playing ? (
        <>
          <Hints hints={state.hints} total={6} />
          <SearchBox
            ref={inputRef}
            countries={countries}
            guessed={state.guesses.map((g) => g.code)}
            disabled={busy}
            busy={busy}
            onSubmit={submit}
            message={message}
            onClearMessage={() => setMessage(null)}
          />
        </>
      ) : (
        <>
          {!showResults && (
            <button className="btn primary block" onClick={() => setShowResults(true)}>View result</button>
          )}
        </>
      )}

      <GuessList guesses={state.guesses} max={state.maxGuesses} />

      {!playing && showResults && (
        <Results state={state} postUrl={postUrl} onClose={() => setShowResults(false)} onStats={() => setShowStats(true)} />
      )}
      {showStats && <StatsModal stats={state.stats} onClose={() => setShowStats(false)} todayAttempts={state.status === 'won' ? attemptsUsed : null} />}

    </main>
  );
}

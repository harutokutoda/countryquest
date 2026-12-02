import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES, getState, submitGuess, getTodayPuzzle, PUBLIC_COUNTRIES } from '../src/server/game.js';

function memStore() {
  const m = new Map();
  return {
    async get(k) { return m.get(k) ?? undefined; },
    async set(k, v, o) { if (o?.nx && m.has(k)) return false; m.set(k, v); return true; },
    async del(k) { m.delete(k); },
    _m: m,
  };
}
const NOW = new Date('2026-11-20T12:00:00Z');
const other = (code) => COUNTRIES.find((c) => c.code !== code);

test('public country list leaks no coordinates or answer-related data', () => {
  assert.equal(PUBLIC_COUNTRIES.length, 195);
  for (const c of PUBLIC_COUNTRIES) assert.deepEqual(Object.keys(c).sort(), ['alts', 'code', 'flag', 'name']);
});

test('initial state reveals only hint 1 and no answer', async () => {
  const s = memStore();
  const st = await getState(s, 'u1', NOW);
  assert.equal(st.status, 'playing');
  assert.equal(st.hints.length, 1);
  assert.equal(st.answer, undefined);
  const { answer } = await getTodayPuzzle(s, NOW);
  const json = JSON.stringify(st);
  assert.ok(!json.includes(answer.capital) || answer.capital === answer.name, 'capital leaked');
  assert.ok(!json.includes(`"${answer.name}"`), 'answer name leaked');
});

test('same answer for every user and across refreshes; different on next UTC day', async () => {
  const s = memStore();
  const a = (await getTodayPuzzle(s, NOW)).answer.code;
  assert.equal((await getTodayPuzzle(s, new Date('2026-11-20T00:00:00Z'))).answer.code, a);
  assert.equal((await getTodayPuzzle(s, new Date('2026-11-20T23:59:59Z'))).answer.code, a);
  const next = (await getTodayPuzzle(s, new Date('2026-11-21T00:00:00Z'))).answer.code;
  assert.notEqual(next, a);
});

test('invalid and duplicate guesses do not consume attempts', async () => {
  const s = memStore();
  const { answer } = await getTodayPuzzle(s, NOW);
  const bad = await submitGuess(s, 'u1', 'Narnia', null, NOW);
  assert.equal(bad.ok, false); assert.equal(bad.code, 'unknown');
  const g = other(answer.code);
  const r1 = await submitGuess(s, 'u1', g.name.toLowerCase(), null, NOW);
  assert.equal(r1.ok, true);
  assert.equal(r1.state.guesses.length, 1);
  assert.equal(r1.state.hints.length, 2); // hints unlock per wrong guess
  const dup = await submitGuess(s, 'u1', g.name, null, NOW);
  assert.equal(dup.ok, false); assert.equal(dup.code, 'duplicate');
  assert.equal((await getState(s, 'u1', NOW)).guesses.length, 1);
});

test('refresh cannot reset attempts; users are isolated', async () => {
  const s = memStore();
  const { answer } = await getTodayPuzzle(s, NOW);
  await submitGuess(s, 'u1', other(answer.code).name, null, NOW);
  assert.equal((await getState(s, 'u1', NOW)).guesses.length, 1);
  assert.equal((await getState(s, 'u2', NOW)).guesses.length, 0);
});

test('winning ends the game, reveals answer, updates stats; further guesses rejected', async () => {
  const s = memStore();
  const { answer } = await getTodayPuzzle(s, NOW);
  await submitGuess(s, 'u1', other(answer.code).name, null, NOW);
  const win = await submitGuess(s, 'u1', answer.name, null, NOW);
  assert.equal(win.ok, true);
  assert.equal(win.state.status, 'won');
  assert.equal(win.state.answer.code, answer.code);
  assert.equal(win.state.stats.played, 1);
  assert.equal(win.state.stats.winPct, 100);
  assert.equal(win.state.stats.currentStreak, 1);
  assert.deepEqual(win.state.stats.distribution, [0, 1, 0, 0, 0, 0]);
  const more = await submitGuess(s, 'u1', other(answer.code).name, null, NOW);
  assert.equal(more.ok, false); assert.equal(more.code, 'over');
});

test('six wrong guesses lose and reveal the answer', async () => {
  const s = memStore();
  const { answer } = await getTodayPuzzle(s, NOW);
  const wrong = COUNTRIES.filter((c) => c.code !== answer.code).slice(0, 6);
  let last;
  for (let i = 0; i < 6; i++) {
    assert.equal((await getState(s, 'u1', NOW)).answer, undefined);
    last = await submitGuess(s, 'u1', wrong[i].name, null, NOW);
    assert.equal(last.ok, true);
  }
  assert.equal(last.state.status, 'lost');
  assert.equal(last.state.answer.name, answer.name);
  assert.equal(last.state.hints.length, 6);
  assert.equal(last.state.stats.currentStreak, 0);
  assert.equal(last.state.stats.played, 1);
});

test('stale client after UTC rollover gets new-day error and no attempt used', async () => {
  const s = memStore();
  const day = (await getState(s, 'u1', NOW)).dayIndex;
  const tomorrow = new Date('2026-11-21T00:00:01Z');
  const r = await submitGuess(s, 'u1', 'France', day, tomorrow);
  assert.equal(r.ok, false); assert.equal(r.code, 'new-day');
  assert.equal((await getState(s, 'u1', tomorrow)).guesses.length, 0);
});

test('streak continues across consecutive days and logged-out users cannot play', async () => {
  const s = memStore();
  for (const d of ['2026-11-20', '2026-11-21']) {
    const now = new Date(d + 'T10:00:00Z');
    const { answer } = await getTodayPuzzle(s, now);
    const r = await submitGuess(s, 'u1', answer.name, null, now);
    assert.equal(r.ok, true);
  }
  const st = await getState(s, 'u1', new Date('2026-11-21T20:00:00Z'));
  assert.equal(st.stats.currentStreak, 2);
  assert.equal(st.stats.maxStreak, 2);
  const anon = await submitGuess(s, null, 'France', null, NOW);
  assert.equal(anon.ok, false); assert.equal(anon.code, 'login');
});

test('concurrent guesses cannot double-spend an attempt', async () => {
  const s = memStore();
  const { answer } = await getTodayPuzzle(s, NOW);
  const [a, b] = COUNTRIES.filter((c) => c.code !== answer.code);
  const [r1, r2] = await Promise.all([submitGuess(s, 'u1', a.name, null, NOW), submitGuess(s, 'u1', b.name, null, NOW)]);
  assert.equal([r1, r2].filter((r) => r.ok).length, 1);
  assert.equal((await getState(s, 'u1', NOW)).guesses.length, 1);
});

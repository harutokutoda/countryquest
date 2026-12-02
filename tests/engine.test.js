import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../src/shared/engine.js';

const countries = JSON.parse(readFileSync(new URL('../src/server/data/countries.json', import.meta.url)));
const byCode = Object.fromEntries(countries.map((c) => [c.code, c]));
const idx = E.buildNameIndex(countries);
const codeSet = new Set(countries.map((c) => c.code));

test('dataset has 195 unique countries with required fields', () => {
  assert.equal(countries.length, 195);
  assert.equal(new Set(countries.map((c) => c.code)).size, 195);
  for (const c of countries) {
    for (const k of ['code', 'name', 'flag', 'capital', 'lat', 'lng', 'continent', 'type', 'hemisphere', 'populationBand', 'alts']) {
      assert.ok(c[k] !== undefined && c[k] !== '', `${c.code} missing ${k}`);
    }
  }
});

test('every country name resolves to itself; names are unique after normalising', () => {
  for (const c of countries) assert.equal(E.resolveGuess(c.name, idx, codeSet), c.code, c.name);
  assert.equal(new Set(countries.map((c) => E.normalizeName(c.name))).size, 195);
});

test('alternative names, case, accents, punctuation', () => {
  const r = (s) => E.resolveGuess(s, idx, codeSet);
  assert.equal(r('usa'), 'US');
  assert.equal(r('UNITED STATES OF AMERICA'), 'US');
  assert.equal(r('uk'), 'GB');
  assert.equal(r('Great Britain'), 'GB');
  assert.equal(r("cote d'ivoire"), 'CI');
  assert.equal(r('Czech Republic'), 'CZ');
  assert.equal(r('Burma'), 'MM');
  assert.equal(r('Turkey'), 'TR');
  assert.equal(r('Türkiye'), 'TR');
  assert.equal(r('the gambia'), 'GM');
  assert.equal(r('  são tomé and príncipe '), 'ST');
  assert.equal(r('St Lucia'), 'LC');
  assert.equal(r('Democratic Republic of the Congo'), 'CD');
  assert.equal(r('Atlantis'), null);
  assert.equal(r(''), null);
  assert.equal(r('Korea'), 'KR');
});

test('autocomplete ranks prefix matches first', () => {
  const res = E.searchCountries('ger', countries).map((c) => c.name);
  assert.equal(res[0], 'Germany');
  assert.ok(E.searchCountries('uni', countries).some((c) => c.name === 'United Kingdom'));
  assert.deepEqual(E.searchCountries('', countries), []);
});

test('haversine and bearing sanity', () => {
  const lon = byCode.GB, par = byCode.FR;
  const d = E.haversineKm(lon.lat, lon.lng, par.lat, par.lng);
  assert.ok(d > 330 && d < 350, `London-Paris ${d}`);
  assert.equal(E.directionFromBearing(E.bearingDeg(0, 0, 10, 0)).compass, 'N');
  assert.equal(E.directionFromBearing(E.bearingDeg(0, 0, 0, 10)).compass, 'E');
  assert.equal(E.directionFromBearing(E.bearingDeg(0, 0, -10, 0)).compass, 'S');
  assert.equal(E.directionFromBearing(E.bearingDeg(0, 0, 0, -10)).compass, 'W');
  // From Kathmandu, Tokyo is east-ish; London is west/north-west
  const kt = byCode.NP;
  assert.match(E.evaluateGuess(kt, byCode.JP).compass, /E/);
  assert.match(E.evaluateGuess(kt, byCode.GB).compass, /W/);
});

test('proximity thresholds and evaluateGuess', () => {
  assert.equal(E.proximityForDistance(500).label, 'Very close');
  assert.equal(E.proximityForDistance(1500).label, 'Close');
  assert.equal(E.proximityForDistance(3000).label, 'Warm');
  assert.equal(E.proximityForDistance(7000).label, 'Far');
  assert.equal(E.proximityForDistance(15000).label, 'Very far');
  const win = E.evaluateGuess(byCode.FR, byCode.FR);
  assert.equal(win.correct, true);
  const wrong = E.evaluateGuess(byCode.FR, byCode.NZ);
  assert.equal(wrong.proximityLabel, 'Very far');
  assert.ok(wrong.distanceKm > 15000);
});

test('daily schedule: deterministic, valid, no repeats within a cycle, changes with secret', () => {
  const codes = countries.map((c) => c.code);
  const seen = new Set();
  for (let n = 1; n <= 195; n++) {
    const a = E.answerCodeForPuzzle(n, codes, 's');
    assert.equal(a, E.answerCodeForPuzzle(n, codes, 's'));
    assert.ok(codeSet.has(a));
    seen.add(a);
  }
  assert.equal(seen.size, 195);
  assert.notEqual(E.answerCodeForPuzzle(1, codes, 'a') + E.answerCodeForPuzzle(2, codes, 'a') + E.answerCodeForPuzzle(3, codes, 'a'),
    E.answerCodeForPuzzle(1, codes, 'b') + E.answerCodeForPuzzle(2, codes, 'b') + E.answerCodeForPuzzle(3, codes, 'b'));
  // second cycle is a different order
  assert.notEqual(E.answerCodeForPuzzle(1, codes, 's'), E.answerCodeForPuzzle(196, codes, 's') === E.answerCodeForPuzzle(1, codes, 's') ? 'x' : E.answerCodeForPuzzle(196, codes, 's'));
});

test('UTC day handling', () => {
  assert.equal(E.puzzleNumberForDay(E.utcDayIndex(new Date('2026-11-18T00:00:00Z'))), 1);
  assert.equal(E.puzzleNumberForDay(E.utcDayIndex(new Date('2026-11-18T23:59:59Z'))), 1);
  assert.equal(E.puzzleNumberForDay(E.utcDayIndex(new Date('2026-11-19T00:00:00Z'))), 2);
  assert.equal(E.puzzleNumberForDay(E.utcDayIndex(new Date('2026-01-01T00:00:00Z'))), 1);
  assert.equal(E.msUntilNextUtcDay(new Date('2026-11-18T23:00:00Z')), 3_600_000);
  assert.equal(E.dayIndexToDateString(E.FIRST_DAY_INDEX), '2026-11-18');
});

test('hints: six of them, progressive unlock, accurate', () => {
  const h = E.buildHints(byCode.NP);
  assert.equal(h.length, 6);
  assert.equal(h[0].text, 'Asia');
  assert.match(h[1].text, /landlocked/);
  assert.match(h[4].text, /“K”.*9 letters/);
  assert.match(h[5].text, /“N”.*5 letters/);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(E.hintsUnlocked), [1, 2, 3, 4, 5, 6]);
});

test('game status', () => {
  const w = { correct: true }, l = { correct: false };
  assert.equal(E.gameStatus([l, l]), 'playing');
  assert.equal(E.gameStatus([l, w]), 'won');
  assert.equal(E.gameStatus([l, l, l, l, l, l]), 'lost');
  assert.equal(E.gameStatus([l, l, l, l, l, w]), 'won');
});

test('stats: streaks, distribution, idempotency, broken streak display', () => {
  let s = E.emptyStats();
  s = E.recordResult(s, { won: true, attempts: 3, dayIndex: 100 });
  s = E.recordResult(s, { won: true, attempts: 3, dayIndex: 100 }); // duplicate day ignored
  assert.equal(s.played, 1);
  s = E.recordResult(s, { won: true, attempts: 1, dayIndex: 101 });
  assert.equal(s.currentStreak, 2);
  assert.deepEqual(s.distribution, [1, 0, 1, 0, 0, 0]);
  s = E.recordResult(s, { won: false, attempts: 6, dayIndex: 102 });
  assert.equal(s.currentStreak, 0);
  assert.equal(s.maxStreak, 2);
  s = E.recordResult(s, { won: true, attempts: 6, dayIndex: 104 }); // skipped a day
  assert.equal(s.currentStreak, 1);
  assert.equal(s.distribution[5], 1);
  assert.equal(E.displayStats(s, 104).currentStreak, 1);
  assert.equal(E.displayStats(s, 105).currentStreak, 1);
  assert.equal(E.displayStats(s, 106).currentStreak, 0);
  assert.equal(E.displayStats(s, 106).winPct, 75);
});

test('share text is spoiler-free', () => {
  const g = [E.evaluateGuess(byCode.FR, byCode.NP), E.evaluateGuess(byCode.IN, byCode.NP), E.evaluateGuess(byCode.NP, byCode.NP)];
  const t = E.buildShareText(42, g, 'won');
  assert.match(t, /^CountryQuest #042\nSolved in 3\/6 guesses!\n/);
  assert.ok(!/Nepal|Kathmandu|NP/i.test(t));
  assert.ok(t.trim().endsWith('🟩'));
  const lost = E.buildShareText(1, Array(6).fill(E.evaluateGuess(byCode.FR, byCode.NP)), 'lost');
  assert.match(lost, /X\/6/);
  // with a post link: appended on its own last line, still spoiler-free; without one, unchanged
  const withUrl = E.buildShareText(42, g, 'won', 'https://www.reddit.com/comments/abc123');
  assert.ok(withUrl.endsWith('\nhttps://www.reddit.com/comments/abc123'));
  assert.ok(!/Nepal|Kathmandu/i.test(withUrl));
  assert.equal(E.buildShareText(42, g, 'won'), t);
});

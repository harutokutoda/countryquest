// Pure game engine: no React, no Devvit, no I/O. Used by both server (validation)
// and client (autocomplete, share text). Contains NO answer data.

export const MAX_GUESSES = 6;
export const FIRST_PUZZLE_DATE = '2026-11-18'; // Puzzle #1 (UTC)
export const MS_PER_DAY = 86_400_000;

// ---------- UTC day handling ----------
export function utcDayIndex(date = new Date()) {
  return Math.floor(date.getTime() / MS_PER_DAY);
}
export function dayIndexToDateString(dayIndex) {
  return new Date(dayIndex * MS_PER_DAY).toISOString().slice(0, 10);
}
export const FIRST_DAY_INDEX = Math.floor(Date.parse(FIRST_PUZZLE_DATE + 'T00:00:00Z') / MS_PER_DAY);
/** Puzzle number is 1-based; days before launch clamp to #1. */
export function puzzleNumberForDay(dayIndex) {
  return Math.max(1, dayIndex - FIRST_DAY_INDEX + 1);
}
export function formatPuzzleNumber(n) {
  return String(n).padStart(3, '0');
}
export function msUntilNextUtcDay(now = new Date()) {
  return (utcDayIndex(now) + 1) * MS_PER_DAY - now.getTime();
}

// ---------- Deterministic schedule ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
/**
 * Same country list + same secret => same answer for everyone, every time.
 * Each cycle of N days is a fresh seeded shuffle, so no repeats within a cycle.
 */
export function answerCodeForPuzzle(puzzleNumber, codes, secret = '') {
  const sorted = [...codes].sort();
  const n = sorted.length;
  const idx = puzzleNumber - 1;
  const cycle = Math.floor(idx / n);
  const pos = idx % n;
  const rand = mulberry32(hashString(`${secret}:cycle:${cycle}`));
  const order = sorted.slice();
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order[pos];
}

// ---------- Name matching ----------
export function normalizeName(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bst\.?\b/g, 'saint')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\bthe\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
/** Build a lookup: normalized name/alt -> country code. Works with public or full records. */
export function buildNameIndex(countries) {
  const map = new Map();
  for (const c of countries) {
    for (const n of [c.name, ...(c.alts || [])]) {
      const key = normalizeName(n);
      if (key && !map.has(key)) map.set(key, c.code);
    }
  }
  return map;
}
export function resolveGuess(input, nameIndex, codeSet) {
  const key = normalizeName(input);
  if (!key) return null;
  if (nameIndex.has(key)) return nameIndex.get(key);
  const up = String(input).trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(up) && codeSet?.has(up)) return up; // allow raw ISO code from autocomplete
  return null;
}
/** Autocomplete: prefix matches first, then substring, then alt-name matches. */
export function searchCountries(query, countries, limit = 8) {
  const q = normalizeName(query);
  if (!q) return [];
  const scored = [];
  for (const c of countries) {
    const n = normalizeName(c.name);
    let score = -1;
    if (n === q) score = 0;
    else if (n.startsWith(q)) score = 1;
    else if (n.split(' ').some((w) => w.startsWith(q))) score = 2;
    else if (n.includes(q)) score = 3;
    else if ((c.alts || []).some((a) => normalizeName(a).startsWith(q))) score = 4;
    else if ((c.alts || []).some((a) => normalizeName(a).includes(q) && q.length >= 3)) score = 5;
    if (score >= 0) scored.push([score, c]);
  }
  scored.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name));
  return scored.slice(0, limit).map((x) => x[1]);
}

// ---------- Geometry ----------
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
export function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}
/** Initial compass bearing from point 1 to point 2, 0-360 (0 = north). */
export function bearingDeg(lat1, lng1, lat2, lng2) {
  const y = Math.sin(rad(lng2 - lng1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lng2 - lng1));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}
const ARROWS = ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'];
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export function directionFromBearing(b) {
  const i = Math.round((((b % 360) + 360) % 360) / 45) % 8;
  return { arrow: ARROWS[i], compass: COMPASS[i], index: i };
}
export const PROXIMITY_LEVELS = [
  { key: 'very-close', label: 'Very close', maxKm: 1000, square: '🟨' },
  { key: 'close', label: 'Close', maxKm: 2500, square: '🟨' },
  { key: 'warmer', label: 'Warm', maxKm: 5000, square: '🟧' },
  { key: 'far', label: 'Far', maxKm: 9000, square: '🟥' },
  { key: 'very-far', label: 'Very far', maxKm: Infinity, square: '🟥' },
];
export function proximityForDistance(km) {
  return PROXIMITY_LEVELS.find((l) => km < l.maxKm);
}

/** Compute feedback for one wrong guess. Both args are full country records (server side). */
export function evaluateGuess(guess, answer) {
  if (guess.code === answer.code) {
    return { code: guess.code, correct: true, distanceKm: 0, bearing: 0, arrow: '🎯', compass: '', proximity: 'correct', proximityLabel: 'Correct!', square: '🟩' };
  }
  const distanceKm = Math.round(haversineKm(guess.lat, guess.lng, answer.lat, answer.lng));
  const bearing = Math.round(bearingDeg(guess.lat, guess.lng, answer.lat, answer.lng));
  const dir = directionFromBearing(bearing);
  const prox = proximityForDistance(distanceKm);
  return { code: guess.code, correct: false, distanceKm, bearing, arrow: dir.arrow, compass: dir.compass, proximity: prox.key, proximityLabel: prox.label, square: prox.square };
}

// ---------- Hints ----------
export const POPULATION_LABELS = {
  under1: 'fewer than 1 million people',
  '1to10': 'roughly 1–10 million people',
  '10to50': 'roughly 10–50 million people',
  '50to100': 'roughly 50–100 million people',
  over100: 'more than 100 million people',
};
const TYPE_LABELS = {
  island: 'It is an island nation.',
  landlocked: 'It is landlocked (no ocean coastline).',
  coastal: 'It has an ocean coastline and is not an island nation.',
};
const letterCount = (str) => [...String(str)].filter((ch) => /\p{L}/u.test(ch)).length;
/** All 6 hints for an answer. The server only releases hint k once it is earned. */
export function buildHints(answer) {
  return [
    { id: 'continent', title: 'Continent', text: answer.continent },
    { id: 'type', title: 'Geography', text: TYPE_LABELS[answer.type] },
    { id: 'hemisphere', title: 'Hemisphere', text: `Its capital is in the ${answer.hemisphere} hemisphere.` },
    { id: 'population', title: 'Population', text: `Home to ${POPULATION_LABELS[answer.populationBand]}.` },
    { id: 'capital', title: 'Capital', text: `The capital starts with “${[...answer.capital][0].toUpperCase()}” and has ${letterCount(answer.capital)} letters.` },
    { id: 'name', title: 'Final clue', text: `The country’s name starts with “${[...answer.name][0].toUpperCase()}” and has ${letterCount(answer.name)} letters.` },
  ];
}
/** Hint 1 is visible from the start; each wrong guess unlocks one more (6 hints across 6 guesses). */
export function hintsUnlocked(wrongGuesses) {
  return Math.min(6, wrongGuesses + 1);
}

// ---------- Game state ----------
export function gameStatus(guessResults, maxGuesses = MAX_GUESSES) {
  if (guessResults.some((g) => g.correct)) return 'won';
  if (guessResults.length >= maxGuesses) return 'lost';
  return 'playing';
}

// ---------- Stats ----------
export function emptyStats() {
  return { played: 0, won: 0, currentStreak: 0, maxStreak: 0, distribution: [0, 0, 0, 0, 0, 0], lastDay: null };
}
/** Record a finished game. Idempotent per day. */
export function recordResult(stats, { won, attempts, dayIndex }) {
  const s = { ...emptyStats(), ...stats, distribution: [...(stats?.distribution ?? [0, 0, 0, 0, 0, 0])] };
  if (s.lastDay === dayIndex) return s;
  s.played += 1;
  if (won) {
    s.won += 1;
    s.currentStreak = s.lastDay === dayIndex - 1 && s.currentStreak > 0 ? s.currentStreak + 1 : 1;
    s.maxStreak = Math.max(s.maxStreak, s.currentStreak);
    s.distribution[Math.min(5, Math.max(0, attempts - 1))] += 1;
  } else {
    s.currentStreak = 0;
  }
  s.lastDay = dayIndex;
  return s;
}
/** Streak shown to the player: breaks if they missed a whole day. */
export function displayStats(stats, todayIndex) {
  const s = { ...emptyStats(), ...stats };
  const alive = s.lastDay !== null && s.lastDay >= todayIndex - 1;
  return { ...s, currentStreak: alive ? s.currentStreak : 0, winPct: s.played ? Math.round((s.won / s.played) * 100) : 0 };
}

// ---------- Sharing (spoiler-free) ----------
export function buildShareText(puzzleNumber, guessResults, status, postUrl = '') {
  const head = `CountryQuest #${formatPuzzleNumber(puzzleNumber)}`;
  const line = status === 'won' ? `Solved in ${guessResults.length}/${MAX_GUESSES} guesses!` : `Couldn't solve it today (X/${MAX_GUESSES})`;
  const text = `${head}\n${line}\n${guessResults.map((g) => g.square).join(' ')}`;
  return postUrl ? `${text}\n${postUrl}` : text;
}

export function formatKm(km) {
  return `${km.toLocaleString('en-US')} km`;
}

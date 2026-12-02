// Server-side game logic. Storage is injected (Devvit redis in prod, a Map in tests).
// The answer is computed here and NEVER leaves the server until the game is over.
import countriesData from './data/countries.json' with { type: 'json' };
import {
  MAX_GUESSES, utcDayIndex, puzzleNumberForDay, answerCodeForPuzzle, buildNameIndex, resolveGuess,
  evaluateGuess, buildHints, hintsUnlocked, gameStatus, recordResult, displayStats, emptyStats,
  msUntilNextUtcDay,
} from '../shared/engine.js';

export const COUNTRIES = countriesData;
const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
const NAME_INDEX = buildNameIndex(COUNTRIES);
const CODE_SET = new Set(COUNTRIES.map((c) => c.code));
const CODES = COUNTRIES.map((c) => c.code);

/** Only what the client needs for autocomplete. No coordinates, no hints, no answer data. */
export const PUBLIC_COUNTRIES = COUNTRIES.map((c) => ({ code: c.code, name: c.name, flag: c.flag, alts: c.alts }));

const SECRET_KEY = 'cq:secret';
const gameKey = (user, day) => `cq:game:${day}:${user}`;
const statsKey = (user) => `cq:stats:${user}`;
const lockKey = (user, day) => `cq:lock:${day}:${user}`;

export async function getSecret(store) {
  let s = await store.get(SECRET_KEY);
  if (!s) {
    const fresh = Array.from({ length: 4 }, () => Math.random().toString(36).slice(2)).join('') + Date.now().toString(36);
    await store.set(SECRET_KEY, fresh, { nx: true });
    s = (await store.get(SECRET_KEY)) ?? fresh;
  }
  return s;
}

export async function getTodayPuzzle(store, now = new Date()) {
  const dayIndex = utcDayIndex(now);
  const number = puzzleNumberForDay(dayIndex);
  const answer = BY_CODE.get(answerCodeForPuzzle(number, CODES, await getSecret(store)));
  return { dayIndex, number, answer };
}

async function loadGame(store, user, day) {
  const raw = await store.get(gameKey(user, day));
  return raw ? JSON.parse(raw) : { results: [] };
}
async function loadStats(store, user) {
  const raw = await store.get(statsKey(user));
  return raw ? JSON.parse(raw) : emptyStats();
}

function publicView({ puzzle, game, stats, now }) {
  const status = gameStatus(game.results);
  const wrong = game.results.filter((r) => !r.correct).length;
  const hints = buildHints(puzzle.answer).slice(0, status === 'playing' ? hintsUnlocked(wrong) : 6);
  const view = {
    puzzleNumber: puzzle.number,
    dayIndex: puzzle.dayIndex,
    maxGuesses: MAX_GUESSES,
    status,
    guesses: game.results.map((r) => ({ ...r, ...pickName(r.code) })),
    hints: status === 'playing' ? hints : hints,
    stats: displayStats(stats, puzzle.dayIndex),
    msUntilNext: msUntilNextUtcDay(now),
  };
  if (status !== 'playing') {
    const a = puzzle.answer;
    view.answer = {
      code: a.code, name: a.name, flag: a.flag, capital: a.capital, continent: a.continent,
      facts: buildFacts(a),
    };
  }
  return view;
}
function pickName(code) {
  const c = BY_CODE.get(code);
  return { name: c.name, flag: c.flag };
}

function populationText(m) {
  if (m >= 1) return `${m} million`;
  if (m >= 0.01) return `${Math.round(m * 1000)} thousand`;
  return Math.round(m * 1e6).toLocaleString('en-US');
}

export function buildFacts(a) {
  const f = a.facts || {};
  const out = [`Its capital is ${a.capital}.`];
  if (f.areaKm2) out.push(`It covers about ${Math.round(f.areaKm2).toLocaleString('en-US')} km².`);
  if (a.populationM) out.push(`Roughly ${populationText(a.populationM)} people live there.`);
  if (f.languages?.length) out.push(`Languages include ${f.languages.slice(0, 3).join(', ')}.`);
  // Only when there is exactly one: several currencies would make "its currency" misleading.
  if (f.currencies?.length === 1) out.push(`Its currency is the ${f.currencies[0]}.`);
  out.push(f.borders ? `It shares land borders with ${f.borders} ${f.borders === 1 ? 'country' : 'countries'}.` : 'It has no land borders with other countries.');
  return out.slice(0, 5);
}

export async function getState(store, user, now = new Date()) {
  const puzzle = await getTodayPuzzle(store, now);
  if (!user) {
    // Logged-out viewers can read the board but not play.
    return publicView({ puzzle, game: { results: [] }, stats: emptyStats(), now });
  }
  const [game, stats] = await Promise.all([loadGame(store, user, puzzle.dayIndex), loadStats(store, user)]);
  return publicView({ puzzle, game, stats, now });
}

/** Returns { ok:true, state, result } or { ok:false, error, code } (invalid guesses never consume attempts). */
export async function submitGuess(store, user, rawGuess, expectedDay, now = new Date()) {
  if (!user) return { ok: false, status: 401, code: 'login', error: 'Log in to Reddit to play.' };
  const puzzle = await getTodayPuzzle(store, now);
  if (expectedDay != null && expectedDay !== puzzle.dayIndex) {
    return { ok: false, status: 409, code: 'new-day', error: 'A new puzzle is available. Reloading…' };
  }
  const code = resolveGuess(rawGuess, NAME_INDEX, CODE_SET);
  if (!code) return { ok: false, status: 400, code: 'unknown', error: `“${String(rawGuess ?? '').slice(0, 40)}” isn’t a country we recognise.` };

  // Short lock so two quick taps/tabs can't both consume the same attempt.
  const lock = lockKey(user, puzzle.dayIndex);
  const got = await store.set(lock, '1', { nx: true, expiration: new Date(Date.now() + 5000) });
  if (!got) return { ok: false, status: 429, code: 'busy', error: 'One guess at a time!' };
  try {
    const game = await loadGame(store, user, puzzle.dayIndex);
    if (gameStatus(game.results) !== 'playing') return { ok: false, status: 400, code: 'over', error: 'Today’s game is already finished.' };
    if (game.results.some((r) => r.code === code)) {
      return { ok: false, status: 400, code: 'duplicate', error: `You already guessed ${BY_CODE.get(code).name}.` };
    }
    const result = evaluateGuess(BY_CODE.get(code), puzzle.answer);
    game.results.push(result);
    await store.set(gameKey(user, puzzle.dayIndex), JSON.stringify(game), { expiration: new Date(Date.now() + 3 * 86400_000) });
    let stats = await loadStats(store, user);
    const status = gameStatus(game.results);
    if (status !== 'playing') {
      stats = recordResult(stats, { won: status === 'won', attempts: game.results.length, dayIndex: puzzle.dayIndex });
      // Player stats expire 30 days after the player's last finished game (refreshed every time).
      await store.set(statsKey(user), JSON.stringify(stats), { expiration: new Date(Date.now() + 30 * 86400_000) });
    }
    return { ok: true, result: { ...result, ...pickName(code) }, state: publicView({ puzzle, game, stats, now }) };
  } finally {
    await store.del(lock);
  }
}

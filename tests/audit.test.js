import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../src/shared/engine.js';
import { buildFacts } from '../src/server/game.js';

const countries = JSON.parse(readFileSync(new URL('../src/server/data/countries.json', import.meta.url)));
const by = Object.fromEntries(countries.map((c) => [c.name, c]));
const letters = (s) => [...s].filter((ch) => /\p{L}/u.test(ch)).length;

test('hint 5 and 6 letter counts ignore hyphens, apostrophes, dots and spaces (all 195)', () => {
  for (const c of countries) {
    const h = E.buildHints(c);
    assert.equal(Number(/has (\d+) letters/.exec(h[4].text)[1]), letters(c.capital), `${c.name} capital`);
    assert.equal(Number(/has (\d+) letters/.exec(h[5].text)[1]), letters(c.name), `${c.name} name`);
  }
  assert.match(E.buildHints(by.Haiti)[4].text, /has 12 letters/);
  assert.match(E.buildHints(by['United States'])[4].text, /has 12 letters/);
  assert.match(E.buildHints(by['Guinea-Bissau'])[5].text, /has 12 letters/);
});

test('currency fact appears only for countries with exactly one currency', () => {
  assert.ok(!buildFacts(by.Palestine).some((f) => /currency/i.test(f)), 'Palestine has several');
  assert.ok(!buildFacts(by.Bhutan).some((f) => /currency/i.test(f)));
  assert.ok(buildFacts(by.Japan).some((f) => /Japanese yen/.test(f)));
  for (const c of countries) {
    const has = buildFacts(c).some((f) => /currency/i.test(f));
    assert.equal(has, c.facts.currencies.length === 1, c.name);
  }
});

test('population text is sensible for tiny countries', () => {
  assert.ok(buildFacts(by['Vatican City']).some((f) => /Roughly 800 people/.test(f)));
  assert.ok(buildFacts(by.Nauru).some((f) => /Roughly 10 thousand people/.test(f)));
  assert.ok(buildFacts(by.Japan).some((f) => /Roughly 124 million people/.test(f)));
  for (const c of countries) assert.ok(!buildFacts(c).some((f) => /Roughly 0 |Roughly 1 thousand/.test(f)), c.name);
});

test('land border counts only use countries in the list', () => {
  assert.equal(by.Spain.facts.borders, 5);        // Andorra, France, Portugal, Morocco, UK (Gibraltar)
  assert.equal(by.Brazil.facts.borders, 10);      // includes France via French Guiana
  assert.equal(by.China.facts.borders, 14);       // Hong Kong / Macau are China, not neighbours
  assert.equal(by['Sri Lanka'].facts.borders, 0); // no land border
  assert.equal(by.Japan.facts.borders, 0);
});

test('geography type: Australia is an island nation, landlocked/coastal sanity', () => {
  assert.equal(by.Australia.type, 'island');
  assert.equal(by.Nepal.type, 'landlocked');
  assert.equal(by.France.type, 'coastal');
  // no country with zero land borders may be "coastal" (that would be an island)
  for (const c of countries) if (c.type === 'coastal') assert.ok(c.facts.borders > 0, `${c.name} is coastal with no borders`);
});

test('population hint wording and proximity label are unambiguous', () => {
  const t = (name) => E.buildHints(by[name])[3].text;
  assert.equal(t('Japan'), 'Home to more than 100 million people.');
  assert.equal(t('Nauru'), 'Home to fewer than 1 million people.');
  assert.equal(t('Papua New Guinea'), 'Home to roughly 10–50 million people.');
  assert.equal(E.proximityForDistance(3000).label, 'Warm');
});

test('stored player data expires: daily game after 3 days, stats after 30 days (refreshed each game)', async () => {
  const { COUNTRIES, getTodayPuzzle, submitGuess } = await import('../src/server/game.js');
  const opts = new Map(); const m = new Map();
  const s = {
    async get(k) { return m.get(k) ?? undefined; },
    async set(k, v, o) { if (o?.nx && m.has(k)) return false; m.set(k, v); if (o?.expiration) opts.set(k, o.expiration); return true; },
    async del(k) { m.delete(k); },
  };
  const NOW = new Date('2026-11-20T12:00:00Z');
  const { answer } = await getTodayPuzzle(s, NOW);
  for (const c of COUNTRIES.filter((x) => x.code !== answer.code).slice(0, 6)) await submitGuess(s, 'u1', c.name, null, NOW);
  const days = (k) => Math.round((opts.get(k).getTime() - Date.now()) / 86400000);
  const statsKey = [...m.keys()].find((k) => k.startsWith('cq:stats:'));
  const gameKey = [...m.keys()].find((k) => k.startsWith('cq:game:'));
  assert.ok(statsKey && gameKey);
  assert.equal(days(statsKey), 30);
  assert.equal(days(gameKey), 3);
});

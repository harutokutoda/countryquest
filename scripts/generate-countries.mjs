// Builds src/server/data/countries.json (server-only: contains capital coordinates, hints, facts)
// from the open `world-countries` dataset + scripts/capitals.txt (capital coordinates, population).
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
const world = require('world-countries');
const here = path.dirname(fileURLToPath(import.meta.url));

const NAME_OVERRIDES = { TR: 'Turkey' };
const EXTRA_ALTS = {
  US: ['USA', 'America', 'United States of America', 'The States'],
  GB: ['UK', 'Britain', 'Great Britain', 'England', 'United Kingdom of Great Britain and Northern Ireland'],
  CI: ["Côte d'Ivoire", "Cote d'Ivoire"],
  CD: ['Democratic Republic of the Congo', 'DRC', 'Congo-Kinshasa', 'Congo Kinshasa', 'Zaire'],
  CG: ['Congo', 'Congo-Brazzaville', 'Congo Brazzaville'],
  CZ: ['Czech Republic'],
  MM: ['Burma'],
  SZ: ['Swaziland'],
  TR: ['Türkiye', 'Turkiye'],
  MK: ['Macedonia'],
  TL: ['East Timor'],
  CV: ['Cabo Verde'],
  KR: ['Korea', 'Republic of Korea'],
  KP: ['DPRK', 'Democratic Peoples Republic of Korea'],
  VA: ['Vatican', 'Holy See'],
  PS: ['State of Palestine'],
  BS: ['The Bahamas'],
  GM: ['The Gambia'],
  RU: ['Russian Federation'],
  IR: ['Persia'],
  LA: ['Lao PDR'],
  FM: ['Federated States of Micronesia'],
  ST: ['Sao Tome and Principe', 'Sao Tome'],
  AE: ['UAE', 'Emirates'],
  BA: ['Bosnia'],
  TT: ['Trinidad', 'Tobago'],
  AG: ['Antigua', 'Barbuda'],
  KN: ['Saint Kitts', 'St Kitts', 'St Kitts and Nevis'],
  VC: ['St Vincent', 'Saint Vincent', 'St Vincent and the Grenadines'],
  LC: ['St Lucia'],
  PG: ['PNG'],
  NL: ['Holland'],
  MM2: [],
};
// Whole territory on islands (shared-island countries like Haiti/Brunei/Timor-Leste stay "coastal").
const ISLAND = new Set('AG BH BS BB KM CV CU CY DM FJ FM GD IS JM JP KI KN LC MG MV MH MT MU NR NZ PH PW SG SB ST SC TO TT TV VC VU WS GB IE LK ID PG AU'.split(' '));

const rows = readFileSync(path.join(here, 'capitals.txt'), 'utf8')
  .split('\n').filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('|'));
const cap = new Map(rows.map(([c, name, lat, lng, pop]) => [c, { name, lat: +lat, lng: +lng, pop: +pop }]));

// Land borders: only count countries in this game's list. Overseas territories count for their country
// (French Guiana -> France, Gibraltar -> UK); disputed/other entries (Kosovo, Western Sahara, Hong Kong...) are skipped.
const BORDER_MAP = { GUF: 'FRA', GIB: 'GBR' };
const NO_LAND_BORDER = new Set(['LK']); // the dataset lists India, but there is no land border
const popBand = (m) => (m < 1 ? 'under1' : m < 10 ? '1to10' : m < 50 ? '10to50' : m < 100 ? '50to100' : 'over100');

const selected = world.filter((c) => c.unMember || c.cca2 === 'VA' || c.cca2 === 'PS');
const selectedCca3 = new Set(selected.map((c) => c.cca3));
const countBorders = (c) => (NO_LAND_BORDER.has(c.cca2) ? 0
  : new Set((c.borders || []).map((b) => BORDER_MAP[b] || b).filter((b) => selectedCca3.has(b) && b !== c.cca3)).size);
const out = [];
for (const c of selected) {
  const k = cap.get(c.cca2);
  if (!k) throw new Error('Missing capital data for ' + c.cca2);
  const name = NAME_OVERRIDES[c.cca2] || c.name.common;
  const continent = c.region === 'Americas' ? (c.subregion === 'South America' ? 'South America' : 'North America') : c.region;
  const type = c.landlocked ? 'landlocked' : ISLAND.has(c.cca2) ? 'island' : 'coastal';
  const alts = [...new Set([c.name.official, ...(c.altSpellings || []).filter((a) => a.length > 2), c.cca2, c.cca3, ...(EXTRA_ALTS[c.cca2] || [])])]
    .filter((a) => a && a.toLowerCase() !== name.toLowerCase());
  out.push({
    code: c.cca2,
    name,
    flag: c.flag,
    capital: k.name || c.capital[0],
    lat: k.lat,
    lng: k.lng,
    continent,
    type,
    hemisphere: `${k.lat >= 0 ? 'Northern' : 'Southern'} & ${k.lng >= 0 ? 'Eastern' : 'Western'}`,
    populationM: k.pop,
    populationBand: popBand(k.pop),
    alts,
    facts: {
      areaKm2: c.area,
      languages: Object.values(c.languages || {}),
      currencies: Object.values(c.currencies || {}).map((x) => x.name),
      borders: countBorders(c),
      subregion: c.subregion,
    },
  });
}
out.sort((a, b) => a.name.localeCompare(b.name));

// --- validation ---
const errs = [];
if (out.length !== 195) errs.push(`expected 195 countries, got ${out.length}`);
if (new Set(out.map((c) => c.code)).size !== out.length) errs.push('duplicate codes');
const rad = (d) => (d * Math.PI) / 180;
const hav = (a, b, c, d) => { const x = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
for (const c of out) {
  const w = world.find((x) => x.cca2 === c.code);
  if (!c.flag || !c.capital || !c.name) errs.push('missing field ' + c.code);
  if (Math.abs(c.lat) > 90 || Math.abs(c.lng) > 180) errs.push('bad coords ' + c.code);
  const d = hav(c.lat, c.lng, w.latlng[0], w.latlng[1]);
  if (d > 3500) console.log(`WARN far from centroid (${Math.round(d)} km): ${c.name}`);
}
if (errs.length) { console.error(errs.join('\n')); process.exit(1); }
writeFileSync(path.join(here, '../src/server/data/countries.json'), JSON.stringify(out));
const by = (k) => out.reduce((m, c) => ((m[c[k]] = (m[c[k]] || 0) + 1), m), {});
console.log('OK', out.length, by('continent'), by('type'), by('populationBand'));

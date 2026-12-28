// Three independent records in localStorage: the current run, the career records, and settings.
import { validate } from './sim/schema.js';
import { ACHIEVEMENTS } from './data/achievements.js';
import { CHARTERS, MODES } from './data/balance.js';
import { ENDINGS } from './data/endings.js';

const RUN = 'margin-mustard/run';
const BACKUP = 'margin-mustard/run-previous';
const META = 'margin-mustard/records';
const SETTINGS = 'margin-mustard/settings';

function read(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const count = (x) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.min(1e12, x) : 0);

export function loadRun() {
  try {
    return validate(read(RUN)) || validate(read(BACKUP));
  } catch (e) {
    return null;
  }
}
let saves = 0;
export function saveRun(S) {
  if (!S) return false;
  // Every so often keep the last good file, in case the next write is cut short.
  if (saves++ % 12 === 0) {
    const old = read(RUN);
    if (old && isObj(old) && old.seed0 === S.seed0) write(BACKUP, old);
  }
  return write(RUN, S);
}
export function clearRun() {
  try {
    localStorage.removeItem(RUN);
    localStorage.removeItem(BACKUP);
  } catch (e) { /* nothing to clear */ }
}

export const freshMeta = () => ({ v: 1, founded: 0, finished: 0, floated: 0, quarters: 0, burgers: 0, decided: 0, richest: 0, lastRun: '', best: {}, achievements: {}, endings: {} });

export function loadMeta() {
  const d = read(META);
  const m = freshMeta();
  if (!isObj(d) || d.v !== 1) return m;
  for (const k of ['founded', 'finished', 'floated', 'quarters', 'burgers', 'decided', 'richest']) m[k] = count(d[k]);
  m.lastRun = typeof d.lastRun === 'string' ? d.lastRun.slice(0, 60) : '';
  for (const mode of Object.keys(MODES)) for (const ch of Object.keys(CHARTERS)) {
    const b = isObj(d.best) && d.best[`${mode}/${ch}`];
    if (isObj(b)) m.best[`${mode}/${ch}`] = { score: count(b.score), quarters: count(b.quarters), valuation: count(b.valuation), conscience: count(b.conscience) };
  }
  for (const a of ACHIEVEMENTS) if (isObj(d.achievements) && count(d.achievements[a.id])) m.achievements[a.id] = count(d.achievements[a.id]);
  for (const e of ENDINGS) if (isObj(d.endings) && count(d.endings[e.id])) m.endings[e.id] = count(d.endings[e.id]);
  return m;
}
export const saveMeta = (m) => write(META, m);

// Adds a finished run to the records exactly once. Returns true when it set a new best score.
export function recordRun(meta, S, r) {
  const key = `${S.seed0}-${S.tick}-${S.over}`;
  if (meta.lastRun === key) return false;
  meta.lastRun = key;
  meta.finished++;
  if (r.win) meta.floated++;
  meta.quarters += r.quarters;
  meta.burgers += r.sold;
  meta.decided += S.decided;
  meta.richest = Math.max(meta.richest, r.peakCash);
  meta.endings[r.ending.id] = (meta.endings[r.ending.id] || 0) + 1;
  const slot = `${S.mode}/${S.charter}`;
  const b = meta.best[slot] || { score: 0, quarters: 0, valuation: 0, conscience: 0 };
  const better = r.score > b.score;
  meta.best[slot] = { score: Math.max(b.score, r.score), quarters: Math.max(b.quarters, r.quarters), valuation: Math.max(b.valuation, r.valuation), conscience: Math.max(b.conscience, r.conscience) };
  saveMeta(meta);
  return better;
}

export const freshSettings = () => ({ v: 1, music: 0.5, sfx: 0.7, muted: false, haptics: true, motion: 'auto' });
export function loadSettings() {
  const d = read(SETTINGS);
  const s = freshSettings();
  if (!isObj(d)) return s;
  for (const k of ['music', 'sfx']) if (typeof d[k] === 'number' && d[k] >= 0 && d[k] <= 1) s[k] = d[k];
  for (const k of ['muted', 'haptics']) if (typeof d[k] === 'boolean') s[k] = d[k];
  if (['auto', 'reduced', 'full'].includes(d.motion)) s.motion = d.motion;
  return s;
}
export const saveSettings = (s) => write(SETTINGS, s);

export function shredEverything() {
  try {
    for (const k of [RUN, BACKUP, META, SETTINGS]) localStorage.removeItem(k);
  } catch (e) { /* already gone */ }
}

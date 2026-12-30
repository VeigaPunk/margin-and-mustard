// Three independent records: the current run, the career records, and settings.
import { validate } from './sim/schema.js';
import { ACHIEVEMENTS } from './data/achievements.js';
import { CHARTERS, MODES } from './data/balance.js';
import { ENDINGS } from './data/endings.js';
import { nativeSave, nativeLoad, nativeClear } from './bridge.js';

const RUN = 'margin-mustard/run';
const BACKUP = 'margin-mustard/run-previous';
const META = 'margin-mustard/records';
const SETTINGS = 'margin-mustard/settings';

// Every record is written twice: to localStorage, and through the Android shell to app storage, which Android
// flushes when the app is closed. Each copy carries its write time, and the newest valid copy wins.
const STAMP = '@';

function copies(key) {
  const found = [];
  try {
    const raw = localStorage.getItem(key);
    if (raw) found.push({ at: Number(localStorage.getItem(key + STAMP)) || 0, value: JSON.parse(raw) });
  } catch (e) { /* a damaged copy is no copy */ }
  try {
    const raw = nativeLoad(key);
    const cut = raw.indexOf('\n');
    if (cut > 0) found.push({ at: Number(raw.slice(0, cut)) || 0, value: JSON.parse(raw.slice(cut + 1)) });
  } catch (e) { /* likewise */ }
  return found.sort((a, b) => b.at - a.at).map((c) => c.value);
}
function readValid(key, ok) {
  for (const value of copies(key)) {
    try { if (ok(value)) return value; } catch (e) { /* try the next copy */ }
  }
  return null;
}
function write(key, value) {
  let text;
  try {
    text = JSON.stringify(value);
  } catch (e) {
    return false;
  }
  const now = Date.now();
  let ok = false;
  try {
    localStorage.setItem(key, text);
    localStorage.setItem(key + STAMP, String(now));
    ok = true;
  } catch (e) { /* storage full or unavailable */ }
  return nativeSave(key, `${now}\n${text}`) || ok;
}
function erase(key) {
  try {
    localStorage.removeItem(key);
    localStorage.removeItem(key + STAMP);
  } catch (e) { /* already gone */ }
  nativeClear(key);
}
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const count = (x) => (typeof x === 'number' && Number.isFinite(x) && x > 0 ? Math.min(1e12, x) : 0);

export function loadRun() {
  for (const key of [RUN, BACKUP]) {
    for (const copy of copies(key)) {
      try {
        const S = validate(copy);
        if (S) return S;
      } catch (e) { /* try the next copy */ }
    }
  }
  return null;
}
let saves = 0;
export function saveRun(S) {
  if (!S) return false;
  // Every so often keep the last good file, in case the next write is cut short.
  if (saves++ % 12 === 0) {
    const old = readValid(RUN, (d) => isObj(d) && d.seed0 === S.seed0 && !!validate(d));
    if (old) write(BACKUP, old);
  }
  return write(RUN, S);
}
export function clearRun() {
  erase(RUN);
  erase(BACKUP);
}

export const freshMeta = () => ({ v: 1, founded: 0, finished: 0, floated: 0, quarters: 0, burgers: 0, decided: 0, richest: 0, lastRun: '', best: {}, achievements: {}, endings: {} });

export function loadMeta() {
  const nums = ['founded', 'finished', 'floated', 'quarters', 'burgers', 'decided', 'richest'];
  const d = readValid(META, (x) => isObj(x) && x.v === 1 && isObj(x.best) && isObj(x.achievements) && isObj(x.endings)
    && nums.every((k) => x[k] === undefined || Number.isFinite(x[k])) && (x.lastRun === undefined || typeof x.lastRun === 'string'));
  const m = freshMeta();
  if (!d) return m;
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
  const b = meta.best[slot];
  const better = r.score > (b ? b.score : 0);
  if (!b || better) meta.best[slot] = { score: r.score, quarters: r.quarters, valuation: r.valuation, conscience: r.conscience };
  saveMeta(meta);
  return better;
}

export const freshSettings = () => ({ v: 1, music: 0.5, sfx: 0.7, muted: false, haptics: true, motion: 'auto' });
export function loadSettings() {
  const ok = (x) => isObj(x) && (
    (typeof x.music === 'number' && x.music >= 0 && x.music <= 1) || (typeof x.sfx === 'number' && x.sfx >= 0 && x.sfx <= 1)
    || typeof x.muted === 'boolean' || typeof x.haptics === 'boolean' || ['auto', 'reduced', 'full'].includes(x.motion));
  const d = readValid(SETTINGS, ok);
  const s = freshSettings();
  if (!d) return s;
  for (const k of ['music', 'sfx']) if (typeof d[k] === 'number' && d[k] >= 0 && d[k] <= 1) s[k] = d[k];
  for (const k of ['muted', 'haptics']) if (typeof d[k] === 'boolean') s[k] = d[k];
  if (['auto', 'reduced', 'full'].includes(d.motion)) s.motion = d.motion;
  return s;
}
export const saveSettings = (s) => write(SETTINGS, s);

export function shredEverything() {
  for (const k of [RUN, BACKUP, META, SETTINGS]) erase(k);
}

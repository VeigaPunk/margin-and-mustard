// Validation for saved runs. Untrusted JSON in, a safe state (or null) out.
import { CHARTERS, MODES, CAPS } from '../data/balance.js';
import { UPGRADE_IDS, UPGRADE_MAX, POLICY_IDS, ACTIONS } from '../data/actions.js';
import { RESOLUTION_BY_ID } from '../data/resolutions.js';
import { DILEMMA_BY_ID } from '../data/events.js';
import { TUTORIAL } from '../data/copy.js';
import { newState, SCHEMA, HIST_MAX } from './engine.js';
import { MOD_KEYS } from './model.js';
import { clamp } from './util.js';

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const has = (t, id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(t, id);
const num = (x, lo, hi, dflt) => (typeof x === 'number' && Number.isFinite(x) ? clamp(x, lo, hi) : dflt);
const int = (x, lo, hi, dflt) => Math.round(num(x, lo, hi, dflt));
const str = (x, max, dflt = '') => (typeof x === 'string' ? x.slice(0, max) : dflt);
const BIG = 1e9;

function counts(o, known, max = 1e6) {
  const out = {};
  if (isObj(o)) for (const k of Object.keys(o)) if (known(k) && Number.isFinite(o[k]) && o[k] > 0) out[k] = clamp(Math.round(o[k]), 0, max);
  return out;
}
function sums(o) {
  const out = { trust: {}, scrutiny: {}, board: {} };
  if (!isObj(o)) return out;
  for (const k in out) if (isObj(o[k])) for (const c of Object.keys(o[k]).slice(0, 40)) if (Number.isFinite(o[k][c])) out[k][str(c, 24)] = clamp(o[k][c], -1e5, 1e5);
  return out;
}

export function validate(d) {
  if (!isObj(d) || d.v !== SCHEMA) return null;
  if (!Object.prototype.hasOwnProperty.call(CHARTERS, d.charter) || !Object.prototype.hasOwnProperty.call(MODES, d.mode)) return null;
  // Without these the save is not a company, only a rumour of one.
  for (const k of ['cash', 'trust', 'tick', 'q', 'qt', 'seed']) if (typeof d[k] !== 'number' || !Number.isFinite(d[k])) return null;

  const S = newState({ charter: d.charter, mode: d.mode, seed: d.seed });
  const f = S; // defaults
  S.seed0 = int(d.seed0, 0, 4294967295, f.seed);
  S.tick = int(d.tick, 0, BIG, 0);
  S.t = num(d.t, 0, BIG, S.tick * 0.1);
  S.q = int(d.q, 0, 9999, 0);
  S.qt = num(d.qt, 0, 120.1, 0);
  S.cash = num(d.cash, -1e6, BIG, 0);
  for (const k of ['trust', 'scrutiny', 'board', 'disease', 'morale']) S[k] = num(d[k], 0, 100, f[k]);
  S.soil = num(d.soil, 10, 100, 100);
  S.feed = num(d.feed, 0, CAPS.feed, 60);
  S.cattle = num(d.cattle, 0, 200, 18);
  S.patties = num(d.patties, 0, 1000, 0);
  S.debt = num(d.debt, 0, BIG, 0);
  S.loanQ = int(d.loanQ, -1, 9999, -1);
  S.arrears = num(d.arrears, 0, BIG, 0);
  S.memos = int(d.memos, 0, 999, 0);
  S.warnings = int(d.warnings, 0, 9, 0);
  S.overdraft = num(d.overdraft, 0, 60, 0);
  for (const id of UPGRADE_IDS) S.up[id] = int(isObj(d.up) ? d.up[id] : 0, 0, UPGRADE_MAX, 0);
  for (const id of POLICY_IDS) S.pol[id] = isObj(d.pol) && d.pol[id] === true;
  S.buffs = (Array.isArray(d.buffs) ? d.buffs : []).slice(0, 60)
    .filter((b) => isObj(b) && MOD_KEYS.includes(b.key) && Number.isFinite(b.val) && Number.isFinite(b.left) && b.left !== 0)
    .map((b) => ({ key: b.key, val: clamp(b.val, -10, 10), left: b.left < 0 ? -1 : Math.min(b.left, 3600), label: str(b.label, 60) }));
  S.resolutions = [...new Set(Array.isArray(d.resolutions) ? d.resolutions : [])].filter((id) => has(RESOLUTION_BY_ID, id));
  S.draft = [...new Set(Array.isArray(d.draft) ? d.draft : [])].filter((id) => has(RESOLUTION_BY_ID, id) && !S.resolutions.includes(id)).slice(0, 3);
  S.queue = (Array.isArray(d.queue) ? d.queue : []).slice(0, 20).filter((x) => isObj(x) && has(DILEMMA_BY_ID, x.id) && Number.isFinite(x.at)).map((x) => ({ id: x.id, at: x.at }));
  S.uses = counts(d.uses, (k) => has(ACTIONS, k), 200);
  S.used = counts(d.used, (k) => has(ACTIONS, k));
  S.seen = counts(d.seen, (k) => has(DILEMMA_BY_ID, k));
  S.recent = (Array.isArray(d.recent) ? d.recent : []).filter((x) => has(DILEMMA_BY_ID, x)).slice(-6);
  S.dilemmaAt = num(d.dilemmaAt, 0, S.t + 400, S.t + 40);
  S.ambientAt = num(d.ambientAt, 0, S.t + 400, S.t + 40);
  for (const k of ['sold', 'earned', 'dirtySecs', 'inquiryAt']) S[k] = num(d[k], 0, BIG, 0);
  for (const k of ['decided', 'outbreaks', 'inquiries']) S[k] = int(d[k], 0, BIG, 0);
  S.peakCash = num(d.peakCash, 0, BIG, Math.max(0, S.cash));
  S.profit = num(d.profit, -1e5, 1e5, 0);
  S.reported = num(d.reported, -1e5, 1e5, 0);
  for (const k in S.ext) S.ext[k] = num(isObj(d.ext) ? d.ext[k] : 0, 0, BIG, 0);
  S.why = sums(d.why);
  S.whyLast = sums(d.whyLast);
  if (isObj(d.qs)) for (const k in S.qs) S.qs[k] = num(d.qs[k], -BIG, BIG, S.qs[k]);
  S.reports = (Array.isArray(d.reports) ? d.reports : []).filter((r) => isObj(r) && typeof r.grade === 'string' && Number.isFinite(r.q)).slice(-60)
    .map((r) => ({ q: int(r.q, 0, 9999, 0), grade: str(r.grade, 2), adjusted: num(r.adjusted, -BIG, BIG, 0), target: num(r.target, -BIG, BIG, 0), met: r.met === true }));
  S.hist = (Array.isArray(d.hist) ? d.hist : []).filter((h) => Array.isArray(h) && h.length === 3 && h.every(Number.isFinite)).slice(-HIST_MAX).map((h) => h.map((v) => clamp(v, -1e7, 1e7)));
  S.tutorial = [...new Set(Array.isArray(d.tutorial) ? d.tutorial : [])].filter((id) => TUTORIAL.some((t) => t.id === id));
  for (const k of ['recovered', 'debtfree', 'paidup']) if (isObj(d.flags) && d.flags[k] === true) S.flags[k] = true;
  S.log = (Array.isArray(d.log) ? d.log : []).filter((l) => isObj(l) && typeof l.text === 'string').slice(0, 60)
    .map((l) => ({ q: int(l.q, 1, 9999, 1), d: int(l.d, 1, 30, 1), text: str(l.text, 400), kind: str(l.kind, 10, 'note') }));

  // Phase must be backed by its data; otherwise repair to something playable.
  S.phase = 'run';
  if (d.phase === 'dilemma' && has(DILEMMA_BY_ID, d.dilemma)) {
    S.phase = 'dilemma';
    S.dilemma = d.dilemma;
  } else if (d.phase === 'review' && isObj(d.report)) {
    const rep = {};
    for (const k of ['q', 'revenue', 'running', 'adjusted', 'target', 'trading', 'orders', 'capital', 'other', 'sold', 'open', 'close', 'trust0', 'trust', 'scrutiny0', 'scrutiny', 'board', 'marks', 'bonus']) rep[k] = num(d.report[k], -BIG, BIG, 0);
    rep.grade = ['A+', 'A', 'B', 'C', 'D', 'E', 'F'].includes(d.report.grade) ? d.report.grade : 'C';
    rep.met = d.report.met === true;
    rep.cooked = d.report.cooked === true;
    S.report = rep;
    S.phase = 'review';
  } else if (d.phase === 'resolution' && S.draft.length) {
    S.phase = 'resolution';
  } else if (d.phase === 'over' && ['floated', 'bankrupt', 'trust', 'dismissed'].includes(d.over)) {
    S.phase = 'over';
    S.over = d.over;
  }
  if (S.phase !== 'resolution') S.draft = [];
  return S;
}

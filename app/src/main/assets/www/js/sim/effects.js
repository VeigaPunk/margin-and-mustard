// Applies the effect vocabulary documented in data/events.js, and describes it for the interface.
import { CAPS } from '../data/balance.js';
import { POLICIES } from '../data/actions.js';
import { clamp, rnd } from './util.js';
import { herdCap, storeCap } from './model.js';

export function bump(S, key, delta, cause) {
  const before = S[key];
  S[key] = clamp(before + delta, 0, 100);
  const actual = S[key] - before;
  if (S.why[key] && actual !== 0) S.why[key][cause] = (S.why[key][cause] || 0) + actual;
}

export const scaleCash = (S, n) => Math.round((n * (1 + S.q * 0.06)) / 5) * 5;

export function addBuff(S, b) {
  const secs = b.secs || 0;
  const old = S.buffs.find((x) => x.label === b.label && x.key === b.key);
  if (old && secs > 0) {
    old.val = b.val;
    old.left = Math.min(600, old.left + secs);
  } else {
    S.buffs.push({ key: b.key, val: b.val, left: secs > 0 ? secs : -1, label: b.label });
  }
}

export function setPolicy(S, id, on) {
  if (S.pol[id] === on) return false;
  S.pol[id] = on;
  return true;
}

export function applyFx(S, fx, cause, raw = false) {
  let said = fx.say || '';
  if (fx.cash) S.cash += raw ? fx.cash : scaleCash(S, fx.cash);
  if (fx.debt) S.debt = Math.max(0, S.debt + (raw ? fx.debt : scaleCash(S, fx.debt)));
  for (const k of ['trust', 'scrutiny', 'board']) if (fx[k]) bump(S, k, fx[k], cause);
  if (fx.morale) S.morale = clamp(S.morale + fx.morale, 0, 100);
  if (fx.disease) S.disease = clamp(S.disease + fx.disease, 0, 69);
  if (fx.soil) S.soil = clamp(S.soil + fx.soil, 10, CAPS.soil);
  if (fx.feed) S.feed = clamp(S.feed + fx.feed, 0, CAPS.feed);
  if (fx.cattle) S.cattle = clamp(S.cattle + fx.cattle, 0, Math.max(S.cattle, herdCap(S)));
  if (fx.patties) S.patties = clamp(S.patties + fx.patties, 0, Math.max(S.patties, storeCap(S)));
  if (fx.pattiesPct) S.patties = Math.max(0, S.patties * (1 + fx.pattiesPct));
  if (fx.memos) {
    S.memos += fx.memos;
    S.ext.memos += fx.memos;
  }
  if (fx.clearMemos) S.memos = 0;
  if (fx.payArrears) {
    S.cash -= S.arrears;
    if (S.arrears >= 200) S.flags.paidup = true;
    S.arrears = 0;
    setPolicy(S, 'latePay', false);
  }
  if (fx.off) for (const id of fx.off) setPolicy(S, id, false);
  if (fx.ext) for (const k in fx.ext) S.ext[k] = Math.max(0, (S.ext[k] || 0) + fx.ext[k]);
  if (fx.buff) for (const b of Array.isArray(fx.buff) ? fx.buff : [fx.buff]) addBuff(S, b);
  if (fx.later) S.queue.push({ id: fx.later.id, at: S.t + fx.later.secs });
  if (fx.chance) {
    const p = typeof fx.chance.p === 'function' ? fx.chance.p(S) : fx.chance.p;
    said = applyFx(S, rnd(S) < p ? fx.chance.win : fx.chance.lose, cause, raw) || said;
  }
  return said;
}

const NAMES = { trust: 'trust', scrutiny: 'scrutiny', board: 'board pressure', morale: 'morale', feed: 'feed', soil: 'soil', cattle: 'cattle', disease: 'disease', patties: 'patties' };
const UP_IS_BAD = { scrutiny: 1, board: 1, disease: 1 };
const sign = (n) => (n > 0 ? '+' : '\u2212') + Math.abs(n);

function describeBuff(b) {
  const span = b.secs ? ` for ${b.secs}s` : ', permanently';
  const pct = (v) => sign(Math.round((v - 1) * 100)) + '%';
  const f = {
    demandAdd: () => [`${sign(b.val)} demand${span}`, b.val > 0],
    priceAdd: () => [`${b.val > 0 ? '+' : '\u2212'}$${Math.abs(b.val).toFixed(2)} per burger${span}`, b.val > 0],
    overheadAdd: () => [`${b.val > 0 ? '+' : '\u2212'}$${Math.abs(b.val).toFixed(2)}/s costs${span}`, b.val < 0],
    overheadMul: () => [`running costs ${pct(b.val)}${span}`, b.val < 1],
    lineMul: () => [`factory output ${pct(b.val)}${span}`, b.val > 1],
    feedMul: () => [`feed yield ${pct(b.val)}${span}`, b.val > 1],
    serviceMul: () => [`service ${pct(b.val)}${span}`, b.val > 1],
    interestMul: () => [`interest ${pct(b.val)}${span}`, b.val < 1],
    moraleAdd: () => [`morale drains ${b.val > 0 ? 'slower' : 'faster'}${span}`, b.val > 0],
    scrutinyAdd: () => [`scrutiny fades ${b.val < 0 ? 'faster' : 'slower'}${span}`, b.val < 0],
  }[b.key];
  const [text, good] = f ? f() : [b.label, true];
  return { text, good };
}

// -> [{ text, good: true|false|null }], used for the consequence chips on dilemma cards.
export function describeFx(S, fx) {
  const out = [];
  if (fx.cash) {
    const n = scaleCash(S, fx.cash);
    out.push({ text: `${n > 0 ? '+' : '\u2212'}$${Math.abs(n)}`, good: n > 0 });
  }
  if (fx.debt) out.push({ text: `+$${scaleCash(S, fx.debt)} debt`, good: false });
  if (fx.payArrears) out.push({ text: `\u2212$${Math.round(S.arrears)}`, good: false });
  for (const k in NAMES) if (fx[k]) out.push({ text: `${sign(fx[k])} ${NAMES[k]}`, good: UP_IS_BAD[k] ? fx[k] < 0 : fx[k] > 0 });
  if (fx.pattiesPct) out.push({ text: `${sign(Math.round(fx.pattiesPct * 100))}% of stock`, good: false });
  if (fx.off) for (const id of fx.off) if (S.pol[id]) out.push({ text: `stops: ${POLICIES[id].name.toLowerCase()}`, good: null });
  if (fx.buff) for (const b of Array.isArray(fx.buff) ? fx.buff : [fx.buff]) out.push(describeBuff(b));
  if (fx.memos) out.push({ text: 'creates a memo', good: false });
  if (fx.clearMemos) out.push({ text: 'empties the drawer', good: true });
  if (fx.chance) out.push({ text: 'uncertain', good: null });
  return out;
}

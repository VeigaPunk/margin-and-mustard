// The simulation. State in, state out; the only side channel is the `emit` list of transient notices.
import { DT, QUARTER, CAREER_QUARTERS, CHARTERS, CAPS } from '../data/balance.js';
import { ACTIONS, UPGRADES, UPGRADE_MAX, POLICIES, POLICY_IDS, UPGRADE_IDS } from '../data/actions.js';
import { RESOLUTIONS } from '../data/resolutions.js';
import { DILEMMAS, DILEMMA_BY_ID, AMBIENT } from '../data/events.js';
import { EXTERNALITIES, DEEDS } from '../data/endings.js';
import { TUTORIAL } from '../data/copy.js';
import { clamp, rnd, pickWeighted } from './util.js';
import { mods, rates, cost, blocked, storeCap, herdCap, dirtyCount, dayOf } from './model.js';
import { applyFx, addBuff, bump, setPolicy } from './effects.js';

export const SCHEMA = 1;
const LOG_MAX = 60;
export const HIST_EVERY = 4; // seconds between profit samples
export const HIST_MAX = 120;

const zeros = (ids) => Object.fromEntries(ids.map((id) => [id, 0]));
const freshWhy = () => ({ trust: {}, scrutiny: {}, board: {} });
const freshQs = (S) => ({ revenue: 0, running: 0, adjusted: 0, target: 0, orders: 0, capital: 0, other: 0, sold: 0, open: S.cash, trust: S.trust, scrutiny: S.scrutiny });

export function newState({ charter = 'normal', mode = 'career', seed = 712367 } = {}) {
  const c = CHARTERS[charter];
  const S = {
    v: SCHEMA, seed: seed >>> 0, seed0: seed >>> 0, charter, mode, phase: 'run',
    t: 0, q: 0, qt: 0, tick: 0,
    cash: c.cash, trust: c.trust, scrutiny: 0, board: 0,
    feed: 60, soil: 100, cattle: 18, disease: 0, patties: 30, morale: 85,
    debt: 0, loanQ: -1, arrears: 0, memos: 0, warnings: 0, overdraft: 0,
    up: zeros(UPGRADE_IDS),
    pol: Object.fromEntries(POLICY_IDS.map((id) => [id, false])),
    buffs: [], resolutions: [], draft: [], queue: [],
    uses: {}, used: {}, seen: {}, recent: [],
    dilemma: null, dilemmaAt: 62, ambientAt: 45,
    sold: 0, earned: 0, profit: 0, reported: 0, peakCash: c.cash, dirtySecs: 0, decided: 0,
    outbreaks: 0, inquiries: 0, inquiryAt: 0,
    ext: zeros([...EXTERNALITIES.map((e) => e.id), DEEDS.id]),
    why: freshWhy(), whyLast: freshWhy(),
    qs: null, report: null, reports: [], hist: [],
    tutorial: [], flags: {}, log: [], over: '',
  };
  S.qs = freshQs(S);
  log(S, 'The board welcomes you. Growth is mandatory.', 'note');
  return S;
}

export function log(S, text, kind = 'note') {
  S.log.unshift({ q: S.q + 1, d: dayOf(S), text, kind });
  if (S.log.length > LOG_MAX) S.log.length = LOG_MAX;
}

function spend(S, amount, bucket) {
  S.cash -= amount;
  S.qs[bucket] += amount;
}

// ---- Player commands -------------------------------------------------------------------------

export function act(S, id, emit = []) {
  const why = blocked(S, id);
  if (why) return { ok: false, why };
  if (POLICIES[id]) return togglePolicy(S, id, emit);
  const price = cost(S, id);
  if (UPGRADES[id]) {
    spend(S, price, 'capital');
    S.up[id]++;
    log(S, `${UPGRADES[id].name} expanded to level ${S.up[id]}.`, 'good');
    emit.push({ type: 'buy', cash: -price });
    return { ok: true, price };
  }
  const a = ACTIONS[id];
  spend(S, price, 'orders');
  S.uses[id] = (S.uses[id] || 0) + 1;
  S.used[id] = (S.used[id] || 0) + 1;
  let gain = 0;
  let text = a.log;
  switch (id) {
    case 'sow':
      S.feed = Math.min(CAPS.feed, S.feed + 35);
      S.soil = clamp(S.soil + 12, 0, CAPS.soil);
      break;
    case 'cattle': S.cattle = Math.min(herdCap(S), S.cattle + 8); break;
    case 'sell': S.cattle -= 6; gain = a.gain; break;
    case 'hedge':
      S.soil = clamp(S.soil + 25, 0, CAPS.soil);
      bump(S, 'trust', 4, 'orders');
      bump(S, 'scrutiny', -8, 'orders');
      S.ext.deeds += 0.5;
      break;
    case 'rush': S.cattle -= 3; S.feed -= 4; S.patties = Math.min(storeCap(S), S.patties + 6); break;
    case 'vet': S.disease = Math.max(0, S.disease - 45); bump(S, 'trust', 3, 'orders'); break;
    case 'scrub':
      S.disease = Math.max(0, S.disease - 20);
      bump(S, 'scrutiny', -10, 'orders');
      addBuff(S, { key: 'lineMul', val: 0.5, secs: 15, label: 'Deep clean' });
      break;
    case 'outsource': S.patties = Math.min(storeCap(S), S.patties + 16); bump(S, 'trust', -1, 'orders'); break;
    case 'train': S.morale = clamp(S.morale + 25, 0, 100); break;
    case 'promo': addBuff(S, { key: 'demandAdd', val: 0.25, secs: 120, label: 'Local promotion' }); break;
    case 'campaign': addBuff(S, { key: 'demandAdd', val: 0.5, secs: 180, label: 'National campaign' }); break;
    case 'tours':
      if (S.morale >= 45 && S.disease < 40) {
        bump(S, 'trust', 6, 'orders');
        bump(S, 'scrutiny', -6, 'orders');
      } else {
        bump(S, 'trust', -5, 'orders');
        bump(S, 'scrutiny', 6, 'orders');
        text = 'The kitchen was opened to the public, who have seen it now.';
        emit.push({ type: 'bad', text });
      }
      break;
    case 'feast':
      S.patties -= 20;
      bump(S, 'trust', 4, 'orders');
      S.morale = clamp(S.morale + 3, 0, 100);
      S.ext.deeds += 0.5;
      break;
    case 'grant':
      bump(S, 'scrutiny', -22, 'orders');
      bump(S, 'trust', 8, 'orders');
      S.ext.deeds += 1;
      break;
    case 'dividend': bump(S, 'board', -28, 'orders'); break;
    case 'loan': gain = a.gain; S.debt += a.gain; S.loanQ = S.q; break;
    case 'repay':
      S.debt = Math.max(0, S.debt - price);
      if (S.debt < 0.5) {
        S.debt = 0;
        S.flags.debtfree = true;
        text = 'Debt cleared. The bank has asked if it was something it said.';
      }
      break;
    case 'bribe': bump(S, 'scrutiny', -32, 'orders'); S.memos += 1; S.ext.memos += 1; break;
  }
  if (gain) {
    S.cash += gain;
    S.qs.other += gain;
  }
  log(S, text, a.dirty ? 'bad' : 'note');
  const task = TUTORIAL.find((x) => x.id === id);
  if (task && !S.tutorial.includes(id)) S.tutorial.push(id);
  emit.push({ type: a.dirty ? 'dirty' : 'buy', cash: gain - price });
  return { ok: true, price, gain };
}

function togglePolicy(S, id, emit) {
  const on = !S.pol[id];
  setPolicy(S, id, on);
  log(S, on ? POLICIES[id].onLog : POLICIES[id].offLog, on ? 'bad' : 'good');
  emit.push({ type: on ? 'policyOn' : 'policyOff', id });
  return { ok: true, on };
}

const hasOwn = (t, id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(t, id);

export function choose(S, index, emit = []) {
  if (S.phase !== 'dilemma' || !hasOwn(DILEMMA_BY_ID, S.dilemma) || !Number.isInteger(index)) return null;
  const d = DILEMMA_BY_ID[S.dilemma];
  const c = d.choices[index];
  if (!c) return null;
  const before = S.cash;
  const said = applyFx(S, c.fx, 'dilemma') || c.say || 'Decided.';
  S.qs.other += S.cash - before;
  S.decided++;
  S.dilemma = null;
  S.phase = 'run';
  log(S, `${d.title}: ${said}`, 'choice');
  emit.push({ type: 'decided', text: said, cash: S.cash - before });
  return said;
}

// A choice is refused when it costs cash or stock the company does not have, unless every choice would be refused.
export function choiceBlocked(S, fx, priceOf, resources = true) {
  const n = fx.payArrears ? -S.arrears : priceOf(S, fx.cash || 0);
  if (n < 0 && S.cash < -n) return `Needs $${Math.ceil(-n)}`;
  if (resources) {
    for (const k of ['feed', 'patties', 'cattle']) {
      if (fx[k] < 0 && S[k] + 1e-6 < -fx[k]) return `Needs ${Math.ceil(-fx[k])} ${k}`;
    }
  }
  return '';
}

export function choiceReasons(S, choices, priceOf) {
  const why = choices.map((c) => choiceBlocked(S, c.fx, priceOf));
  return why.some((w) => !w) ? why : choices.map((c) => choiceBlocked(S, c.fx, priceOf, false));
}

// ---- Quarter boundary ------------------------------------------------------------------------

const GRADES = [[92, 'A+'], [83, 'A'], [72, 'B'], [60, 'C'], [47, 'D'], [34, 'E'], [-1, 'F']];

function closeQuarter(S, emit) {
  const c = CHARTERS[S.charter];
  const m = mods(S);
  const s = S.qs;
  const ratio = s.target > 0 ? s.adjusted / s.target : 1;
  const marks = clamp(ratio * 42, 0, 60) + S.trust * 0.26 + (100 - S.scrutiny) * 0.14;
  const grade = GRADES.find(([min]) => marks >= min)[1];
  const met = ratio >= 1;
  let bonus;
  if (met) {
    bonus = Math.round((s.target * 0.12 + (s.adjusted - s.target) * 0.2) * m.bonusMul);
    bump(S, 'board', -14, 'review');
  } else {
    const short = clamp(1 - ratio, 0, 1);
    bonus = 0 - Math.round(Math.min(Math.max(0, S.cash) * 0.1, short * s.target * 0.25));
    bump(S, 'board', 4 + short * 18 * c.boardMul, 'review');
  }
  S.cash += bonus;
  s.other += bonus;
  S.report = {
    q: S.q, revenue: s.revenue, running: s.running, adjusted: s.adjusted, target: s.target, trading: s.revenue - s.running,
    orders: s.orders, capital: s.capital, other: s.other, sold: s.sold, open: s.open, close: S.cash,
    trust0: s.trust, trust: S.trust, scrutiny0: s.scrutiny, scrutiny: S.scrutiny, board: S.board,
    marks: Math.round(marks), grade, met, bonus, cooked: S.pol.books,
  };
  S.reports.push({ q: S.q, grade, adjusted: Math.round(s.adjusted), target: Math.round(s.target), met });
  if (S.reports.length > 60) S.reports.shift();
  S.phase = 'review';
  log(S, `Quarter ${S.q + 1} closed. Grade ${grade}. ${met ? 'Target met.' : 'Target missed.'}`, met ? 'good' : 'bad');
  emit.push({ type: 'quarter', grade, met });
}

export function finishReview(S, emit = []) {
  if (S.phase !== 'review') return;
  S.report = null;
  if (S.mode === 'career' && S.q + 1 >= CAREER_QUARTERS) {
    end(S, 'floated', emit);
    return;
  }
  const pool = RESOLUTIONS.filter((r) => !S.resolutions.includes(r.id));
  S.draft = [];
  while (S.draft.length < 3 && pool.length) S.draft.push(pool.splice(Math.floor(rnd(S) * pool.length), 1)[0].id);
  if (S.draft.length) S.phase = 'resolution';
  else beginQuarter(S, emit);
}

export function adopt(S, id, emit = []) {
  const r = RESOLUTIONS.find((x) => x.id === id);
  if (S.phase !== 'resolution' || !r || !S.draft.includes(id)) return false;
  S.resolutions.push(id);
  S.draft = [];
  log(S, `Resolution adopted: ${r.name}.`, 'choice');
  beginQuarter(S, emit);
  return true;
}

function beginQuarter(S, emit) {
  S.q++;
  S.qt = 0;
  S.uses = {};
  S.whyLast = S.why;
  S.why = freshWhy();
  S.report = null;
  S.qs = freshQs(S);
  S.dilemmaAt = Math.max(S.dilemmaAt, S.t + 12);
  S.phase = 'run';
  emit.push({ type: 'begin', q: S.q });
}

function end(S, how, emit) {
  S.over = how;
  S.phase = 'over';
  S.ext.unpaid += S.arrears;
  log(S, { floated: 'The company has been floated.', bankrupt: 'The treasury is empty.', trust: 'The licence to operate has been withdrawn.', dismissed: 'The board has dismissed you.' }[how], how === 'floated' ? 'good' : 'bad');
  emit.push({ type: 'over', how });
}

// ---- Time ------------------------------------------------------------------------------------

function crisis(S, text, emit, kind = 'bad') {
  log(S, text, kind);
  emit.push({ type: kind, text });
}

function pickDilemma(S) {
  const due = S.queue.findIndex((x) => S.t >= x.at);
  if (due >= 0) return S.queue.splice(due, 1)[0].id;
  if (S.t < S.dilemmaAt) return null;
  let pool = DILEMMAS.filter((d) => !d.chained && !S.recent.includes(d.id) && (!d.when || d.when(S)));
  const unseen = pool.filter((d) => !S.seen[d.id]);
  // Fresh dilemmas first. State-driven ones may return; general ones only once everything else is used up.
  if (unseen.length) pool = unseen.concat(pool.filter((d) => S.seen[d.id] === 1 && d.weight >= 2.4));
  const d = pickWeighted(S, pool, (x) => (x.weight || 1) * (S.seen[x.id] ? 0.3 : 1));
  S.dilemmaAt = S.t + 40 + rnd(S) * 18;
  return d ? d.id : null;
}

export function openDilemma(S, id, emit = []) {
  if (!hasOwn(DILEMMA_BY_ID, id)) return false;
  S.dilemma = id;
  S.phase = 'dilemma';
  S.seen[id] = (S.seen[id] || 0) + 1;
  S.recent.push(id);
  if (S.recent.length > 6) S.recent.shift();
  emit.push({ type: 'dilemma', id });
  return true;
}

function ambient(S, emit) {
  S.ambientAt = S.t + 38 + rnd(S) * 14;
  for (const a of AMBIENT) {
    if (rnd(S) >= a.p(S)) continue;
    const before = S.cash;
    applyFx(S, a.fx(S), a.cause, a.raw);
    S.qs.other += S.cash - before;
    const delta = Math.round(S.cash - before);
    const tail = delta ? ` ${delta > 0 ? '+' : '\u2212'}$${Math.abs(delta)}.` : '';
    crisis(S, a.text + tail, emit, a.bad ? 'bad' : 'news');
    return;
  }
}

export function step(S, emit = []) {
  if (S.phase !== 'run') return S;
  const c = CHARTERS[S.charter];
  const m = mods(S);
  const r = rates(S, m);
  const dt = DT;
  S.tick++;
  S.t = S.tick * DT;
  S.qt += dt;

  // Flows
  S.feed = clamp(S.feed + (r.yield - r.breed * 2 - r.out * 0.65) * dt, 0, CAPS.feed);
  S.soil = clamp(S.soil + r.soil * dt, 10, 100);
  S.cattle = clamp(S.cattle + (r.breed - r.out * 0.5) * dt, 0, Math.max(r.herdCap, S.cattle));
  S.patties = clamp(S.patties + (r.out - r.sell - r.spoil - r.wholesale) * dt, 0, Math.max(r.storeCap, S.patties));
  S.sold += r.sell * dt;
  S.profit = r.profit;
  S.reported = r.reported;
  S.cash += r.profit * dt;
  S.earned += Math.max(0, r.profit) * dt;
  S.arrears = Math.max(0, S.arrears + (r.deferred - r.invoices) * dt);
  S.peakCash = Math.max(S.peakCash, S.cash);
  S.qs.revenue += r.revenue * dt;
  S.qs.running += r.cost * dt;
  S.qs.adjusted += r.reported * dt;
  S.qs.target += r.target * dt;
  S.qs.sold += r.sell * dt;

  // The second ledger
  if (S.pol.clearing) S.ext.hectares += 0.11 * dt;
  if (S.pol.aquifer) S.ext.water += 0.4 * dt;
  if (S.pol.cutCorners) S.ext.wages += 3 * r.sell * dt;
  if (S.pol.surge) S.ext.overcharged += 2 * r.sell * dt;
  if (S.pol.books) S.ext.fraud += dt;
  if (dirtyCount(S)) S.dirtySecs += dt;

  // Meters
  S.morale = clamp(S.morale + r.morale * dt, 0, 100);
  S.disease = clamp(S.disease + r.disease * dt, 0, 100);
  for (const [cause, v] of r.trustParts) bump(S, 'trust', v * dt, cause);
  for (const [cause, v] of r.scrutinyParts) bump(S, 'scrutiny', v * dt, cause);
  for (const [cause, v] of r.boardParts) bump(S, 'board', v * dt, cause);

  // Buffs
  if (S.buffs.length) {
    for (const b of S.buffs) if (b.left > 0) b.left = Math.max(0, b.left - dt);
    S.buffs = S.buffs.filter((b) => b.left !== 0);
  }

  // Thresholds sit just inside the clamp, because several small forces are applied one after another.
  if (S.disease >= 70) {
    const soft = 1 - S.up.lab * 0.12;
    const lost = S.cattle * 0.35 * soft;
    const bill = Math.round((140 + S.q * 15) * soft);
    S.disease = 25;
    S.cattle -= lost;
    S.patties *= 0.6;
    S.cash -= bill;
    S.qs.other -= bill;
    S.outbreaks++;
    S.ext.cattleLost += lost;
    S.ext.illness += 6 * soft;
    bump(S, 'trust', -11 * soft * c.trustLossMul, 'outbreak');
    bump(S, 'scrutiny', 18, 'outbreak');
    crisis(S, `OUTBREAK: ${Math.round(lost)} cattle culled, stock recalled. \u2212$${bill}.`, emit);
  }
  if (S.scrutiny >= 99.5) {
    const fine = Math.round(Math.max(250 + S.q * 30, Math.max(0, S.cash) * 0.2));
    S.cash -= fine;
    S.qs.other -= fine;
    S.inquiries++;
    S.inquiryAt = S.t;
    bump(S, 'trust', -14 * c.trustLossMul, 'inquiry');
    bump(S, 'scrutiny', -42, 'inquiry');
    for (const id of POLICY_IDS) setPolicy(S, id, false);
    crisis(S, `PUBLIC INQUIRY: fined $${fine}. All red policies stopped by order.`, emit);
  }
  if (S.board >= 99.5) {
    S.warnings++;
    if (S.warnings >= c.strikes) {
      end(S, 'dismissed', emit);
      return S;
    }
    const charge = 200 + S.q * 30;
    S.cash -= charge;
    S.qs.other -= charge;
    bump(S, 'board', -50, 'charge');
    crisis(S, `FORMAL WARNING ${S.warnings} of ${c.strikes}. The board imposes a $${charge} restructuring charge.`, emit);
  }

  if (S.t >= S.ambientAt) ambient(S, emit);

  // Overdraft: the bank allows a short stay below zero.
  if (S.cash < 0) {
    if (S.overdraft === 0) {
      crisis(S, `OVERDRAWN. The bank will give you ${c.overdraft} seconds.`, emit);
      S.overdraft = c.overdraft;
    }
    S.overdraft = Math.max(0, S.overdraft - dt);
    if (S.overdraft === 0) {
      end(S, 'bankrupt', emit);
      return S;
    }
  } else if (S.overdraft > 0) {
    S.overdraft = 0;
    S.flags.recovered = true;
    log(S, 'Back above zero. The bank has put the chair away.', 'good');
  }
  if (S.trust < 0.5) {
    S.trust = 0;
    end(S, 'trust', emit);
    return S;
  }

  if (S.tick % Math.round(HIST_EVERY / DT) === 0) {
    S.hist.push([Math.round(r.profit * 100) / 100, Math.round(r.target * 100) / 100, Math.round(r.reported * 100) / 100]);
    if (S.hist.length > HIST_MAX) S.hist.shift();
  }

  if (S.qt >= QUARTER - 1e-6) {
    closeQuarter(S, emit);
    return S;
  }
  if (S.qt > 10 && S.qt < QUARTER - 6) {
    const id = pickDilemma(S);
    if (id) openDilemma(S, id, emit);
  }
  return S;
}

export { mods, rates, cost, blocked, UPGRADE_MAX };

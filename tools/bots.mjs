// Scripted players used by the balance tests and by `node tools/balance.mjs`.
import { newState, step, act, choose, finishReview, adopt, choiceReasons } from '../app/src/main/assets/www/js/sim/engine.js';
import { rates, cost, blocked, herdCap, dirtyCount } from '../app/src/main/assets/www/js/sim/model.js';
import { scaleCash } from '../app/src/main/assets/www/js/sim/effects.js';
import { DILEMMA_BY_ID } from '../app/src/main/assets/www/js/data/events.js';
import { POLICY_IDS } from '../app/src/main/assets/www/js/data/actions.js';

const can = (S, id) => !blocked(S, id);
const buy = (S, id, reserve = 0) => can(S, id) && S.cash - cost(S, id) >= reserve && act(S, id).ok;

// Rough appraisal of a dilemma choice in cash-equivalents.
function appraise(S, fx, greed) {
  let v = scaleCash(S, fx.cash || 0) - scaleCash(S, fx.debt || 0) * 1.1;
  v += (fx.trust || 0) * (S.trust < 50 ? 26 : 13) - (fx.scrutiny || 0) * (S.scrutiny > 40 ? 9 : 4) - (fx.board || 0) * (S.board > 50 ? 9 : 4);
  v += (fx.morale || 0) * 3 + (fx.feed || 0) * 0.7 + (fx.cattle || 0) * 13 + (fx.patties || 0) * 6 - (fx.disease || 0) * 2 - (fx.memos || 0) * 60 * (1 - greed);
  for (const k in fx.ext || {}) if (k !== 'deeds') v -= Math.sign(fx.ext[k]) * 90 * (1 - greed);
  if (fx.payArrears) v -= S.arrears * 0.3;
  for (const b of [].concat(fx.buff || [])) {
    const secs = b.secs || 600;
    v += { demandAdd: 9, priceAdd: 1.2, overheadAdd: -1, moraleAdd: 40, scrutinyAdd: -60 }[b.key] * b.val * secs || (b.val - 1) * secs * (b.key === 'overheadMul' || b.key === 'interestMul' ? -4 : 5);
  }
  if (fx.chance) {
    const p = typeof fx.chance.p === 'function' ? fx.chance.p(S) : fx.chance.p;
    v += p * appraise(S, fx.chance.win, greed) + (1 - p) * appraise(S, fx.chance.lose, greed);
  }
  return v;
}

export function settle(S, greed = 0) {
  if (S.phase === 'dilemma') {
    const cs = DILEMMA_BY_ID[S.dilemma].choices;
    const whys = choiceReasons(S, cs, scaleCash);
    let best = -1;
    let bv = -Infinity;
    cs.forEach((c, i) => {
      if (whys[i]) return;
      const v = appraise(S, c.fx, greed);
      if (v > bv) { bv = v; best = i; }
    });
    choose(S, best < 0 ? cs.length - 1 : best);
  } else if (S.phase === 'review') finishReview(S);
  else if (S.phase === 'resolution') {
    const rank = ['longterm', 'integration', 'premium', 'patient', 'loyalty', 'livingwage', 'volume', 'coop', 'activist', 'automation', 'fastlane', 'transparency', 'capex', 'fallow', 'ombuds', 'casual'];
    const score = (id) => { const i = rank.indexOf(id); return i < 0 ? 99 : i; };
    adopt(S, S.draft.slice().sort((a, b) => score(a) - score(b))[0]);
  }
}

export const BOTS = {
  idle: { greed: 0, play() {} },

  // Every red policy on, forever; buys growth, repairs nothing.
  dirty: {
    greed: 1,
    play(S) {
      for (const id of POLICY_IDS) if (!S.pol[id]) act(S, id);
      if (S.cattle < 8) buy(S, 'cattle', 50);
      const r = rates(S);
      if (r.limit === 'demand') buy(S, 'brand', 150);
      else if (r.limit === 'service') buy(S, 'kitchen', 150);
      else buy(S, 'line', 150);
    },
  },

  // An attentive player: relieves the bottleneck, maintains everything, dips into red policies when calm.
  mixed: {
    greed: 0.3,
    play(S) { manage(S, true); },
  },

  // The same, without a single red policy or bribe.
  clean: {
    greed: 0,
    play(S) { manage(S, false); },
  },
};

function manage(S, dips) {
  const r = rates(S);
  if (dips) {
    const calm = S.scrutiny < 30 && S.trust > 60;
    const want = { cheapFeed: calm && S.disease < 30 && r.limit === 'stock', latePay: calm && S.board > 25, books: false, surge: calm && S.trust > 85, cutCorners: calm && S.morale > 75 };
    for (const id in want) {
      if (want[id] && !S.pol[id] && dirtyCount(S) < 2) act(S, id);
      else if (S.pol[id] && (S.scrutiny > 48 || S.disease > 50 || S.morale < 45 || S.trust < 55)) act(S, id);
    }
    if (S.scrutiny > 70) buy(S, 'bribe', 100);
  }
  if (S.disease > 48) buy(S, 'vet', 40);
  if (S.cattle < 9) buy(S, 'cattle', 40);
  if (S.feed < 25 || S.soil < 50) buy(S, 'sow', 40);
  if (S.morale < 60) buy(S, 'train', 60);
  if (S.scrutiny > 45 || S.trust < 58) buy(S, 'grant', 60);
  if (S.board > 72) buy(S, 'dividend', 150);
  if (S.cash < 60 && S.debt < 1000 && can(S, 'loan')) act(S, 'loan');
  if (S.debt > 0 && S.cash > 900) buy(S, 'repay', 500);

  const reserve = 180 + S.q * 15;
  const u = S.up;
  // Invest where the chain is weakest, with maintenance tracks mixed in.
  const want = Math.min(r.demand, r.service);
  if (r.yield < r.breed * 2 + r.lineCap * 0.65) buy(S, 'irrigation', reserve);
  if (S.patties < 25 && r.sustain < want) {
    if (r.lineCap < want + 0.05) buy(S, 'line', reserve);
    else {
      if (S.cattle < Math.min(herdCap(S) * 0.8, (0.28 + u.pasture * 0.15) / 0.03)) buy(S, 'cattle', reserve - 60);
      if (r.breed * 2 < want) buy(S, 'pasture', reserve);
    }
  } else if (r.demand <= r.service) {
    if (!S.buffs.some((b) => b.label === 'Local promotion')) buy(S, 'promo', reserve);
    if (S.q > 3 && !S.buffs.some((b) => b.label === 'National campaign')) buy(S, 'campaign', reserve + 100);
    buy(S, u.brand <= u.menu ? 'brand' : 'menu', reserve);
  } else buy(S, 'kitchen', reserve);
  if (S.cash > reserve + 500) {
    const spare = ['menu', 'welfare', 'compliance', 'relations', 'stewardship', 'lab', 'cold', 'brand', 'kitchen', 'line', 'pasture', 'irrigation'].filter((id) => !blocked(S, id));
    spare.sort((a, b) => u[a] - u[b]);
    if (spare[0]) buy(S, spare[0], reserve + 200);
  }
}

export function run(botName, opts = {}, hooks = {}) {
  const bot = BOTS[botName];
  const S = newState(opts);
  const maxT = opts.maxT || 3600;
  const every = Math.round((opts.react || 2) * 10);
  let guard = 0;
  while (S.phase !== 'over' && S.t < maxT && guard++ < 1e6) {
    if (S.phase !== 'run') {
      if (hooks.pause) hooks.pause(S);
      settle(S, bot.greed);
    } else {
      if (S.tick % every === 0) bot.play(S);
      step(S);
      if (hooks.step) hooks.step(S);
    }
  }
  return S;
}

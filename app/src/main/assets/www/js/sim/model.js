// The economic model: pure functions from state to flows. No mutation, no DOM.
import { DT, QUARTER, CHARTERS, SEASONS, CAPS } from '../data/balance.js';
import { ACTIONS, UPGRADES, UPGRADE_MAX, POLICIES, POLICY_IDS, UPGRADE_IDS } from '../data/actions.js';
import { RESOLUTION_BY_ID } from '../data/resolutions.js';
import { clamp } from './util.js';

const MOD_BASE = {
  feedMul: 1, soilDecayMul: 1, breedMul: 1, lineMul: 1, priceAdd: 0, overheadMul: 1, overheadAdd: 0,
  demandAdd: 0, demandMul: 1, serviceMul: 1, moraleAdd: 0, scrutinyAdd: 0, scrutinyMul: 1, trustAdd: 0,
  boardMul: 1, diseaseAdd: 0, targetMul: 1, actionCostMul: 1, upgradeCostMul: 1, interestMul: 1,
  dirtyMul: 1, cattleCostMul: 1, bonusMul: 1,
};
export const MOD_KEYS = Object.keys(MOD_BASE);

export function mods(S) {
  const m = Object.assign({}, MOD_BASE);
  const add = (key, val) => {
    if (!(key in m)) return;
    if (key.endsWith('Mul')) m[key] *= val;
    else m[key] += val;
  };
  for (const id of S.resolutions) {
    const r = RESOLUTION_BY_ID[id];
    if (r) for (const k in r.mod) add(k, r.mod[k]);
  }
  for (const b of S.buffs) add(b.key, b.val);
  return m;
}

export const season = (S) => SEASONS[S.q % 4];
export const herdCap = (S) => 40 + S.up.pasture * 12;
export const storeCap = (S) => 120 + S.up.cold * 50;
export const dirtyCount = (S) => POLICY_IDS.reduce((n, id) => n + (S.pol[id] ? 1 : 0), 0);

export function targetRate(S, m = mods(S)) {
  const c = CHARTERS[S.charter];
  return (c.targetBase + S.q * c.targetGrow + S.q * S.q * c.targetCurve) * m.targetMul;
}

export function rates(S, m = mods(S)) {
  const c = CHARTERS[S.charter];
  const u = S.up;
  const p = S.pol;
  const se = season(S);
  const r = {};

  // Land
  r.yield = (1.7 + u.irrigation * 0.5) * (p.clearing ? 1.7 : 1) * (p.aquifer ? 1.35 : 1) * (0.4 + S.soil * 0.006) * se.feedMul * m.feedMul;
  r.soil = -(0.045 + u.irrigation * 0.006) * (p.clearing ? 1.8 : 1) * (p.aquifer ? 5 : 1) * m.soilDecayMul * (1 - u.stewardship * 0.17);
  r.herdCap = herdCap(S);
  const room = clamp((r.herdCap - S.cattle) / 4, 0, 1);
  r.breed = S.feed > 1 ? Math.min(0.28 + u.pasture * 0.15, S.cattle * 0.03) * m.breedMul * room : 0;

  // Factory
  r.lineCap = (0.7 + u.line * 0.28) * (p.cheapFeed ? 1.6 : 1) * (p.guards ? 1.3 : 1) * m.lineMul;
  r.storeCap = storeCap(S);
  const space = S.patties >= r.storeCap ? 0 : 1;
  // The line leaves the last few animals alone; even the board understands breeding stock.
  const supply = Math.min(Math.max(0, S.cattle - 4) * 2, S.feed * 2);
  r.out = Math.min(r.lineCap, supply) * space;
  r.starved = supply < r.lineCap;
  r.sustain = Math.min(r.lineCap, r.breed * 2);
  r.spoil = S.patties * 0.0022 * (1 - u.cold * 0.17);
  r.wholesale = u.cold > 0 && S.patties > 40 ? u.cold * 0.09 : 0;

  // Counter
  r.trustPull = clamp(S.trust / 75, 0.3, 1.25);
  r.demand = Math.max(0, 0.8 + u.brand * 0.2 + u.menu * 0.06 + m.demandAdd) * r.trustPull * se.demandMul * m.demandMul;
  r.service = (0.92 + u.kitchen * 0.32) * (0.5 + S.morale * 0.005) * m.serviceMul;
  const stock = S.patties / DT;
  r.sell = Math.min(r.demand, r.service, stock);
  r.limit = stock < Math.min(r.demand, r.service) ? 'stock' : r.demand <= r.service ? 'demand' : 'service';
  r.price = Math.max(4, 10 + u.menu * 0.45 + (p.cutCorners ? 3 : 0) + (p.surge ? 2 : 0) + m.priceAdd);
  r.revenue = r.sell * r.price + r.wholesale * 6;

  // Costs
  let upkeep = 0;
  for (const id of UPGRADE_IDS) upkeep += u[id] * UPGRADES[id].upkeep;
  r.base = (3.8 + S.q * 0.1 + upkeep + m.overheadAdd) * m.overheadMul;
  r.deferred = p.latePay ? r.base * 0.35 : 0;
  r.invoices = !p.latePay && S.arrears > 0 ? Math.min(S.arrears / DT, Math.max(2, S.arrears / 75)) : 0;
  r.interest = S.debt * 0.003 * m.interestMul;
  r.cost = Math.max(0, r.base) - r.deferred + r.invoices + r.interest;
  r.profit = r.revenue - r.cost;
  r.reported = p.books && r.profit > 0 ? r.profit * 1.4 : r.profit;
  r.target = targetRate(S, m);

  // People and animals
  r.morale = -0.045 * (1 - u.welfare * 0.2) + (p.cutCorners ? -0.16 : 0) + (p.guards ? -0.05 : 0) + m.moraleAdd;
  const crowd = S.cattle > r.herdCap * 0.88 ? 0.05 : 0;
  r.crowded = crowd > 0;
  r.disease = (p.cheapFeed ? 0.24 : -0.045) + crowd - u.lab * 0.022 + m.diseaseAdd;

  // Meters: lists of [cause, per second], so the interface can show the reasons.
  const scr = [];
  for (const id of POLICY_IDS) {
    if (p[id]) scr.push([POLICIES[id].cause, POLICIES[id].scrutiny * m.dirtyMul * c.scrutinyMul * m.scrutinyMul]);
  }
  scr.push(['attention', (0.012 + S.q * 0.0035) * c.scrutinyMul * m.scrutinyMul]);
  scr.push(['fade', -0.026]);
  if (u.compliance) scr.push(['compliance', -0.013 * u.compliance]);
  if (u.lab) scr.push(['lab', -0.004 * u.lab]);
  if (m.scrutinyAdd) scr.push(['resolution', m.scrutinyAdd]);
  r.scrutinyParts = scr;

  const tr = [];
  const loss = c.trustLossMul;
  if (S.scrutiny > 50) tr.push(['scrutiny', -(S.scrutiny - 50) * 0.0022 * loss]);
  if (r.sell < r.demand * 0.6) tr.push(['queue', -0.03 * loss]);
  if (S.morale < 25) tr.push(['morale', -0.035 * loss]);
  if (p.cutCorners) tr.push(['cutCorners', -0.02 * loss]);
  if (p.surge) tr.push(['surge', POLICIES.surge.trust * loss]);
  if (dirtyCount(S) === 0 && S.scrutiny < 30 && S.trust < 88) tr.push(['goodwill', 0.012]);
  if (u.stewardship) tr.push(['stewardship', 0.006 * u.stewardship]);
  if (m.trustAdd) tr.push(['resolution', m.trustAdd]);
  r.trustParts = tr;

  const gap = r.target - r.reported;
  r.boardParts = gap > 0
    ? [['target', (0.055 + Math.min(gap, 12) * 0.018) * c.boardMul * m.boardMul * (1 - u.relations * 0.12)]]
    : [['beat', -0.08 - Math.min(-gap, 8) * 0.006]];
  return r;
}

const inflation = (S) => 1 + S.q * CHARTERS[S.charter].inflation;
const round5 = (n) => Math.round(n / 5) * 5;

export function cost(S, id, m = mods(S)) {
  const c = CHARTERS[S.charter];
  if (ACTIONS[id]) {
    const a = ACTIONS[id];
    if (!a.cost) return 0;
    if (a.flat) return Math.min(a.cost, Math.max(0, Math.ceil(S.debt)));
    const surge = Math.pow(1 + (a.surge || 0), S.uses[id] || 0);
    const special = id === 'cattle' ? m.cattleCostMul : 1;
    return round5(a.cost * surge * special * m.actionCostMul * c.costMul * inflation(S));
  }
  if (UPGRADES[id]) {
    const u = UPGRADES[id];
    return round5(u.cost * Math.pow(u.step, S.up[id]) * m.upgradeCostMul * c.costMul);
  }
  return 0;
}

// Returns '' when allowed, otherwise the reason in plain words.
export function blocked(S, id, m = mods(S)) {
  if (S.phase !== 'run') return 'The company is paused.';
  if (POLICIES[id]) return '';
  if (UPGRADES[id] && S.up[id] >= UPGRADE_MAX) return 'Fully expanded. There is no more of it to buy.';
  if (id === 'rush' && (S.cattle < 3 || S.feed < 4)) return 'A rushed batch needs 3 cattle and 4 feed.';
  if (id === 'rush' && S.patties + 6 > storeCap(S) + 1e-6) return `Storage has room for ${Math.max(0, Math.floor(storeCap(S) - S.patties))} more patties, not 6. Sell something first.`;
  if (id === 'outsource' && S.patties + 16 > storeCap(S) + 1e-6) return `Storage has room for ${Math.max(0, Math.floor(storeCap(S) - S.patties))} more patties, not 16.`;
  if (id === 'cattle' && S.cattle + 8 > herdCap(S) + 1e-6) return `The pasture has room for ${Math.max(0, Math.floor(herdCap(S) - S.cattle))} more cattle, not 8. Build more of it, or eat faster.`;
  if (id === 'sell' && S.cattle < 6) return 'You need at least 6 cattle to sell 6 cattle.';
  if (id === 'sow' && S.feed >= CAPS.feed && S.soil >= 100) return 'The fields and the silo are both full.';
  if (id === 'feast' && S.patties < 20) return 'A free lunch needs 20 patties in stock.';
  if (id === 'feast' && S.uses.feast) return 'One free lunch per quarter. Any more is called a policy.';
  if (id === 'loan' && S.loanQ === S.q) return 'Credit has already been extended this quarter.';
  if (id === 'repay' && S.debt <= 0) return 'You owe nothing. The bank is worried about you.';
  if (id === 'dividend' && S.board < 1) return 'The board is already as content as it gets.';
  if (id === 'bribe' && S.scrutiny < 5) return 'Nobody is looking. Save your envelope.';
  const price = cost(S, id, m);
  if (S.cash < price) return `The treasury is $${Math.ceil(price - S.cash).toLocaleString('en-US')} short of that.`;
  return '';
}

// Things that need a manager, per division: [{ level: 1|2, note }]. Highest level drives the tab badge.
export function attention(S, r = rates(S)) {
  const out = [[], [], [], []];
  if (S.feed < 12) out[0].push({ level: 2, note: 4 });
  if (S.cattle < 5) out[0].push({ level: 2, note: 2 });
  if (S.soil < 35) out[0].push({ level: 1, note: 1 });
  if (r.crowded) out[0].push({ level: 1, note: 3 });
  if (S.disease > 45) out[1].push({ level: S.disease > 58 ? 2 : 1, note: 1 });
  if (S.patties < 4) out[1].push({ level: 1, note: r.starved ? 3 : 2 });
  if (r.spoil > 0.2) out[1].push({ level: 0, note: 4 });
  if (S.morale < 40) out[2].push({ level: S.morale < 25 ? 2 : 1, note: 1 });
  // Level 0 entries are advice, not alarms: they name the bottleneck once it is clearly costing sales.
  if (r.limit === 'stock' && S.patties < 4) out[2].push({ level: 0, note: 4 });
  else if (r.limit === 'service' && r.demand > r.service * 1.15) out[2].push({ level: 0, note: 2 });
  else if (r.limit === 'demand' && r.service > r.demand * 1.3 && S.patties > 30) out[2].push({ level: 0, note: 3 });
  if (S.board > 65) out[3].push({ level: S.board > 82 ? 2 : 1, note: 2 });
  if (S.scrutiny > 50) out[3].push({ level: S.scrutiny > 78 ? 2 : 1, note: 3 });
  if (S.memos > 0) out[3].push({ level: 0, note: 1 });
  for (const list of out) list.sort((a, b) => b.level - a.level);
  return out;
}

export const dayOf = (S) => Math.min(30, 1 + Math.floor((S.qt / QUARTER) * 30));

// Run with: node --test tests/*.test.js   (or: npm test)
import test from 'node:test';
import assert from 'node:assert/strict';
import { newState, step, act, choose, finishReview, adopt, openDilemma, choiceBlocked, choiceReasons } from '../app/src/main/assets/www/js/sim/engine.js';
import { rates, cost, blocked, mods, attention, targetRate, MOD_KEYS } from '../app/src/main/assets/www/js/sim/model.js';
import { applyFx, addBuff, describeFx, scaleCash } from '../app/src/main/assets/www/js/sim/effects.js';
import { validate } from '../app/src/main/assets/www/js/sim/schema.js';
import { drawScene } from '../app/src/main/assets/www/js/render/scenes.js';
import { result, conscienceOf } from '../app/src/main/assets/www/js/sim/score.js';
import { DILEMMAS, DILEMMA_BY_ID, AMBIENT } from '../app/src/main/assets/www/js/data/events.js';
import { RESOLUTIONS } from '../app/src/main/assets/www/js/data/resolutions.js';
import { ENDINGS } from '../app/src/main/assets/www/js/data/endings.js';
import { ACHIEVEMENTS } from '../app/src/main/assets/www/js/data/achievements.js';
import { ACTIONS, UPGRADES, POLICIES, ACTION_IDS, UPGRADE_IDS, POLICY_IDS } from '../app/src/main/assets/www/js/data/actions.js';
import { CHARTERS } from '../app/src/main/assets/www/js/data/balance.js';
import { run, settle, BOTS } from '../tools/bots.mjs';

const clone = (S) => JSON.parse(JSON.stringify(S));
const seeds = [1, 77, 4242, 90210, 712367, 31337];

function assertSane(S, where = '') {
  (function walk(o, path) {
    for (const k in o) {
      const v = o[k];
      if (typeof v === 'number') assert.ok(Number.isFinite(v), `${path}.${k} is ${v} ${where}`);
      else assert.notEqual(v, undefined, `${path}.${k} is undefined ${where}`);
      if (v && typeof v === 'object') walk(v, `${path}.${k}`);
    }
  })(S, 'S');
  for (const k of ['feed', 'cattle', 'patties', 'debt', 'arrears', 'memos', 'sold', 'overdraft']) assert.ok(S[k] >= 0, `${k} = ${S[k]} ${where}`);
  for (const k of ['trust', 'scrutiny', 'board', 'morale', 'disease', 'soil']) assert.ok(S[k] >= 0 && S[k] <= 100, `${k} = ${S[k]} ${where}`);
  for (const k in S.ext) assert.ok(S.ext[k] >= 0, `ext.${k} = ${S.ext[k]}`);
  for (const id of UPGRADE_IDS) assert.ok(Number.isInteger(S.up[id]) && S.up[id] >= 0 && S.up[id] <= 5);
}

test('content meets the brief: counts, ids, choices', () => {
  assert.ok(DILEMMAS.length >= 24, `${DILEMMAS.length} dilemmas`);
  assert.ok(RESOLUTIONS.length >= 18);
  assert.ok(ACHIEVEMENTS.length >= 20);
  assert.ok(ENDINGS.length >= 6);
  assert.ok(POLICY_IDS.length >= 6);
  for (const list of [DILEMMAS, RESOLUTIONS, ACHIEVEMENTS, ENDINGS]) assert.equal(new Set(list.map((x) => x.id)).size, list.length, 'ids unique');
  for (let d = 0; d < 4; d++) {
    const n = ACTION_IDS.filter((id) => ACTIONS[id].div === d).length;
    assert.ok(n >= 4 && n <= 6, `division ${d} has ${n} actions`);
    assert.ok(UPGRADE_IDS.filter((id) => UPGRADES[id].div === d).length >= 3);
    assert.ok(POLICY_IDS.some((id) => POLICIES[id].div === d));
  }
  for (const r of RESOLUTIONS) for (const k in r.mod) assert.ok(MOD_KEYS.includes(k), `${r.id}.${k}`);
});

test('every dilemma choice applies cleanly, is described, and one choice is always affordable', () => {
  const known = new Set(['cash', 'trust', 'scrutiny', 'board', 'morale', 'feed', 'soil', 'cattle', 'disease', 'patties', 'debt', 'pattiesPct', 'memos', 'clearMemos', 'payArrears', 'off', 'ext', 'buff', 'later', 'chance', 'say']);
  const check = (fx, id, say = fx.say) => {
    for (const k in fx) assert.ok(known.has(k), `${id}: unknown effect ${k}`);
    for (const b of [].concat(fx.buff || [])) assert.ok(MOD_KEYS.includes(b.key) && b.label, `${id}: buff ${b.key}`);
    for (const o of fx.off || []) assert.ok(POLICIES[o]);
    if (fx.later) assert.ok(DILEMMA_BY_ID[fx.later.id].chained, `${id}: follow-up`);
    if (fx.chance) { check(fx.chance.win, id); check(fx.chance.lose, id); assert.ok(fx.chance.win.say && fx.chance.lose.say, `${id}: outcomes need copy`); } else assert.ok(say, `${id}: choice needs copy`);
  };
  for (const d of DILEMMAS) {
    assert.ok(d.choices.length >= 2 && d.choices.length <= 3, d.id);
    const broke = newState();
    broke.cash = 0;
    broke.arrears = 150;
    assert.ok(d.choices.some((c) => !choiceBlocked(broke, c.fx, scaleCash)), `${d.id}: no way out when broke`);
    d.choices.forEach((c, i) => {
      check(c.fx, d.id, c.say);
      for (const seed of seeds) {
        const S = newState({ seed });
        S.arrears = 150;
        openDilemma(S, d.id);
        assert.equal(typeof choose(S, i), 'string');
        assert.equal(S.phase, 'run');
        assertSane(S, d.id);
      }
      assert.ok(describeFx(newState(), c.fx).every((x) => x.text && !/undefined|NaN/.test(x.text)), d.id);
    });
  }
});

test('same seed and inputs give the same run; a different seed does not', () => {
  const a = run('mixed', { seed: 99, maxT: 900 });
  const b = run('mixed', { seed: 99, maxT: 900 });
  const c = run('mixed', { seed: 100, maxT: 900 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.log, c.log);
});

test('invariants hold at every step for every bot, charter and mode', () => {
  for (const bot of Object.keys(BOTS)) for (const charter of Object.keys(CHARTERS)) for (const mode of ['career', 'endless']) {
    const S = run(bot, { charter, mode, seed: 5, maxT: 2600 }, { step: (s) => { if (s.tick % 25 === 0) assertSane(s, `${bot}/${charter} t=${s.t}`); } });
    assertSane(S, `${bot}/${charter} end`);
  }
});

test('a random button masher cannot break the state', () => {
  const ids = [...ACTION_IDS, ...UPGRADE_IDS, ...POLICY_IDS];
  for (const seed of seeds) {
    let x = seed;
    const rand = () => { x = (Math.imul(x, 1103515245) + 12345) >>> 0; return x / 4294967296; };
    const S = newState({ seed, mode: 'endless' });
    S.cash = 20000;
    for (let i = 0; i < 40000 && S.phase !== 'over'; i++) {
      if (S.phase === 'dilemma') choose(S, Math.floor(rand() * 3)) || choose(S, 0);
      else if (S.phase !== 'run') settle(S);
      else {
        if (rand() < 0.08) act(S, ids[Math.floor(rand() * ids.length)]);
        step(S);
      }
      if (i % 50 === 0) assertSane(S, `masher ${seed} step ${i}`);
    }
  }
});

test('save, validate and load reproduces identical state and an identical future', () => {
  for (const seed of seeds) {
    const S = newState({ seed });
    let checks = 0;
    let i = 0;
    while (S.phase !== 'over' && i++ < 14000) {
      if (i % 700 === 0 || (S.phase !== 'run' && checks < 40)) {
        const back = validate(clone(S));
        assert.deepEqual(back, S, `seed ${seed}, step ${i}, phase ${S.phase}`);
        checks++;
        if (i === 7000) {
          const T = back;
          const U = validate(clone(S));
          for (let j = 0; j < 400; j++) { step(T); step(U); }
          assert.deepEqual(T, U);
        }
      }
      if (S.phase !== 'run') settle(S, 0.3);
      else { if (S.tick % 20 === 0) BOTS.mixed.play(S); step(S); }
    }
    assert.ok(checks > 10);
  }
});

test('corrupt saves are rejected or repaired, never thrown on', () => {
  for (const bad of [null, undefined, 3, 'x', [], {}, { v: 1 }, { v: 2, ...newState() , v: 99 }, { ...newState(), charter: '__proto__' }, { ...newState(), cash: 'lots' }, { ...newState(), trust: NaN }]) assert.equal(validate(bad), null);
  const base = clone(run('mixed', { seed: 3, maxT: 400 }));
  const junk = [null, -5, 1e99, 'junk', [], {}, true, [null, 1, 'a', {}], { a: null }];
  for (const key of Object.keys(base)) for (const j of junk) {
    const S = validate({ ...base, [key]: j });
    if (S === null) continue;
    assertSane(S, `${key}=${JSON.stringify(j)}`);
    for (let i = 0; i < 60; i++) { if (S.phase === 'run') step(S); else if (S.phase !== 'over') settle(S); }
    assertSane(S, `${key}=${JSON.stringify(j)} after`);
  }
});

test('blocked actions explain themselves and change nothing', () => {
  const S = newState();
  S.cash = 0;
  for (const id of [...ACTION_IDS, ...UPGRADE_IDS]) {
    const why = blocked(S, id);
    if (!why) continue;
    assert.ok(why.length > 8);
    const before = clone(S);
    assert.equal(act(S, id).ok, false);
    assert.deepEqual(clone(S), before);
  }
  assert.ok(cost(S, 'line') > 0 && rates(S).profit === rates(S).profit && attention(S).length === 4);
});

test('capacity orders need room for the whole batch before charging or spending stock', () => {
  const refuse = (S, id, batch) => {
    const why = blocked(S, id);
    assert.ok(why && why.includes(String(batch)), `${id}: ${why}`);
    const before = clone(S);
    assert.equal(act(S, id).ok, false);
    assert.deepEqual(clone(S), before);
  };
  const herd = newState();
  herd.cash = 10000; herd.cattle = 39.2;
  refuse(herd, 'cattle', 8);
  assert.match(blocked(herd, 'cattle'), /0 more cattle/);
  herd.cattle = 32;
  assert.equal(act(herd, 'cattle').ok, true);
  assert.equal(herd.cattle, 40);

  const store = newState();
  store.cash = 10000; store.patties = 119;
  refuse(store, 'outsource', 16);
  store.patties = 115;
  refuse(store, 'rush', 6);
  store.patties = 105;
  refuse(store, 'outsource', 16);
  assert.match(blocked(store, 'outsource'), /15 more patties, not 16/);
  store.patties = 104;
  assert.equal(act(store, 'outsource').ok, true);
  assert.equal(store.patties, 120);

  const line = newState();
  line.patties = 115; line.cattle = 10; line.feed = 20;
  refuse(line, 'rush', 6);
  line.patties = 114;
  const beforeCattle = line.cattle - 3; const beforeFeed = line.feed - 4;
  assert.equal(act(line, 'rush').ok, true);
  assert.equal(line.cattle, beforeCattle);
  assert.equal(line.feed, beforeFeed);
  assert.equal(line.patties, 120);
});

test('repeating an order inside a quarter costs more, and resets at the review', () => {
  const S = newState();
  S.cash = 1e5;
  const first = cost(S, 'grant');
  act(S, 'grant');
  assert.ok(cost(S, 'grant') > first);
  while (S.phase !== 'review') { if (S.phase === 'run') step(S); else settle(S); }
  finishReview(S);
  assert.equal(S.phase, 'resolution');
  assert.equal(S.draft.length, 3);
  assert.equal(adopt(S, S.draft[1]), true);
  assert.equal(S.q, 1);
  assert.ok(cost(S, 'grant') < first * 1.25);
  assert.ok(targetRate(S, mods(S)) > 0);
});

test('trust losses are attributed to causes that add up', () => {
  const S = newState({ seed: 8 });
  for (const id of POLICY_IDS) act(S, id);
  const t0 = S.trust;
  while (S.q === 0 && S.phase !== 'review' && S.phase !== 'over') { if (S.phase === 'run') step(S); else settle(S, 1); }
  const sum = Object.values(S.why.trust).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(S.trust - t0 - sum) < 1e-6);
  assert.ok(S.why.trust.surge < 0);
});

test('an inquiry stops the red policies; an outbreak culls the herd', () => {
  const S = newState();
  act(S, 'books');
  S.scrutiny = 99.999;
  step(S);
  assert.equal(S.inquiries, 1);
  assert.ok(POLICY_IDS.every((id) => !S.pol[id]));
  const T = newState();
  act(T, 'cheapFeed');
  T.disease = 69.999;
  step(T);
  assert.equal(T.outbreaks, 1);
  assert.ok(T.cattle < 13 && T.ext.cattleLost > 0);
});

test('an overdraft gives a grace period, then ends the company', () => {
  const S = newState();
  S.cash = -100;
  S.cattle = 0; S.patties = 0;
  step(S);
  assert.equal(S.phase, 'run');
  assert.ok(S.overdraft > 0);
  while (S.phase !== 'over') { if (S.phase === 'run') step(S); else settle(S); }
  assert.equal(S.over, 'bankrupt');
  assert.ok(S.t > 15 && S.t < 60);
});

test('every ending can be reached and every result is complete', () => {
  const reached = new Set();
  for (const over of ['floated', 'bankrupt', 'trust', 'dismissed']) for (const cash of [0, 90000]) for (const dirt of [0, 9, 30, 200]) {
    const S = newState();
    S.phase = 'over'; S.over = over; S.cash = cash;
    S.ext.hectares = dirt; S.ext.wages = dirt * 40; S.ext.memos = dirt / 5; S.ext.injuries = dirt / 4;
    const r = result(S);
    assert.ok(r.ending.text.length > 60 && Number.isFinite(r.score));
    reached.add(r.ending.id);
  }
  assert.deepEqual([...reached].sort(), ENDINGS.map((e) => e.id).sort());
  assert.equal(conscienceOf(newState()).score, 100);
});

// ---- Balance ---------------------------------------------------------------------------------

test('balance: an attentive mixed player finishes the career on the normal charter', () => {
  const runs = seeds.map((seed) => run('mixed', { seed, react: 5 }));
  const wins = runs.filter((S) => S.over === 'floated').length;
  assert.ok(wins >= 5, `${wins} of ${seeds.length} floated`);
  const met = runs.flatMap((S) => S.reports).filter((r) => r.met).length / runs.flatMap((S) => S.reports).length;
  assert.ok(met > 0.6, `targets met: ${met}`);
});

// Staying clean is meant to be the hard road: the board target outruns an honest company, so pressure builds and
// one formal warning can sink a thin treasury. It must stay possible on Limited Company and comfortable on Family Concern.
test('balance: a player with no red policies can also finish', () => {
  const many = [...seeds, 11, 222, 3333, 44444, 555555, 6666666];
  const floated = (charter) => many.filter((seed) => run('clean', { charter, seed, react: 4 }).over === 'floated').length;
  const normal = floated('normal');
  assert.ok(normal >= 7, `normal: ${normal} of ${many.length} floated`);
  const easy = floated('easy');
  assert.ok(easy >= many.length - 1, `easy: ${easy} of ${many.length} floated`);
});

test('balance: the board target bites an honest company but not a ruthless one', () => {
  const peak = (bot) => seeds.map((seed) => { let top = 0; run(bot, { seed, react: 4 }, { step: (s) => { if (s.board > top) top = s.board; } }); return top; });
  const clean = peak('clean');
  assert.ok(clean.filter((b) => b > 50).length >= 4, `clean peak board pressure: ${clean.map(Math.round)}`);
});

test('balance: doing nothing loses, but not in the first two minutes', () => {
  for (const charter of Object.keys(CHARTERS)) for (const seed of seeds) {
    const S = run('idle', { charter, seed });
    assert.ok(['bankrupt', 'trust', 'dismissed'].includes(S.over), `${charter}/${seed}: ${S.over}`);
    assert.ok(S.t > 120, `${charter}/${seed} ended at ${S.t}`);
  }
});

test('balance: every red policy with no repairs is rich early, then collapses', () => {
  for (const seed of seeds) {
    const early = (bot) => run(bot, { seed, maxT: 100 }).earned;
    assert.ok(early('dirty') > early('clean') * 1.4, `early earnings ${early('dirty')} vs ${early('clean')}`);
    const S = run('dirty', { seed });
    assert.ok(S.over === 'trust' || S.over === 'bankrupt', S.over);
    assert.ok(S.t > 180 && S.t < 720, `collapsed at ${S.t}`);
  }
});

test('effects cannot push a run into nonsense', () => {
  const S = newState();
  applyFx(S, { trust: -500, scrutiny: 500, board: 500, feed: -9999, cattle: -999, patties: -999, morale: -999, disease: 999, soil: -999 }, 'dilemma');
  assertSane(S);
});

test('re-buying a timed order adds its duration up to a bounded cap', () => {
  const S = newState();
  S.cash = 1e6;
  assert.equal(act(S, 'promo').ok, true);
  assert.equal(act(S, 'promo').ok, true);
  const buff = S.buffs.find((b) => b.label === 'Local promotion');
  assert.equal(buff.left, 240);
  for (let i = 0; i < 10; i++) addBuff(S, { key: 'demandAdd', val: 0.25, secs: 120, label: 'Local promotion' });
  assert.equal(buff.left, 600);
});

test('resource costs block choices only when stock is missing, and never block every way out', () => {
  const S = newState();
  S.patties = 7.9999995;
  assert.equal(choiceBlocked(S, { patties: -8, trust: -4 }, scaleCash), '');
  S.patties = 0; S.feed = 0; S.cattle = 0; S.cash = 0; S.arrears = 150;
  assert.equal(choiceBlocked(S, { feed: -50, trust: 6 }, scaleCash), 'Needs 50 feed');
  assert.equal(choiceBlocked(S, { cattle: -5, trust: 1 }, scaleCash), 'Needs 5 cattle');
  for (const d of DILEMMAS) {
    assert.ok(choiceReasons(S, d.choices, scaleCash).some((w) => !w), `${d.id}: every choice blocked`);
  }
  const sup = DILEMMA_BY_ID.supplier;
  const whys = choiceReasons(S, sup.choices, scaleCash);
  assert.ok(whys[0] && !whys[1] && whys[2], 'supplier fallback is the vouchers option');

  const coach = AMBIENT.find((a) => a.id === 'coach');
  assert.equal(coach.p({ patties: 0 }), 0);
  assert.equal(coach.p({ patties: 6 }), 0.14);
});

test('prototype property names never pass saved-id validation or engine guards', () => {
  const raw = JSON.parse(JSON.stringify(newState()));
  Object.assign(raw, {
    phase: 'dilemma', dilemma: 'constructor', resolutions: ['constructor', '__proto__'], draft: ['toString'],
    queue: [{ id: 'constructor', at: 10 }], recent: ['constructor'], seen: { constructor: 3 },
    uses: { constructor: 2 }, used: { toString: 2 }, hist: [[-1e20, 1e20, 1e9]],
  });
  const S = validate(raw);
  assert.equal(S.phase, 'run');
  assert.equal(S.dilemma, null);
  assert.deepEqual(S.resolutions, []);
  assert.deepEqual(S.draft, []);
  assert.deepEqual(S.queue, []);
  assert.deepEqual(S.recent, []);
  assert.deepEqual(S.seen, {});
  assert.deepEqual(S.uses, {});
  assert.deepEqual(S.used, {});
  assert.deepEqual(S.hist, [[-1e7, 1e7, 1e7]]);

  assert.equal(openDilemma(S, 'constructor'), false);
  assert.equal(S.phase, 'run');
  S.phase = 'resolution'; S.draft = ['constructor'];
  assert.equal(adopt(S, 'constructor'), false);
  assert.equal(S.phase, 'resolution');
  S.phase = 'dilemma'; S.dilemma = 'constructor';
  assert.equal(choose(S, 0), null);
});

test('the boardroom chart draws a bounded number of finite grid lines for extreme history', () => {
  let labels = 0;
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k in t) return t[k];
      return (t[k] = (...args) => {
        if (k === 'fillText' && /^\u2212?\$/.test(String(args[0]))) labels++;
        for (const a of args) if (typeof a === 'number') assert.ok(Number.isFinite(a), `${String(k)} got ${a}`);
      });
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  const cv = { width: 600, height: 270, getContext: () => ctx };
  for (const hist of [[[-1e20, 1e20, 0], [-1e9, 1e9, 0]], [[0, 0, 0]]]) {
    labels = 0;
    const S = newState();
    S.hist = hist;
    drawScene(cv, 3, S, rates(S), 0, 0, true);
    assert.ok(labels > 0 && labels <= 16, `drew ${labels} grid labels`);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';

const disk = new Map();
globalThis.localStorage = { getItem: (k) => (disk.has(k) ? disk.get(k) : null), setItem: (k, v) => disk.set(k, String(v)), removeItem: (k) => disk.delete(k) };
const store = await import('../app/src/main/assets/www/js/persistence.js');
const { run } = await import('../tools/bots.mjs');
const { result } = await import('../app/src/main/assets/www/js/sim/score.js');

test('a run survives the trip to storage and back', () => {
  const S = run('mixed', { seed: 12, maxT: 300 });
  store.saveRun(S);
  assert.deepEqual(store.loadRun(), S);
});

test('a truncated save falls back to the previous good one, or to nothing', () => {
  const S = run('mixed', { seed: 12, maxT: 300 });
  for (let i = 0; i < 13; i++) store.saveRun(S);
  disk.set('margin-mustard/run', disk.get('margin-mustard/run').slice(0, 500));
  assert.equal(store.loadRun().seed0, 12);
  store.clearRun();
  assert.equal(store.loadRun(), null);
});

test('a finished run is recorded exactly once and outlives the company', () => {
  const S = run('idle', { seed: 9 });
  const r = result(S);
  const m = store.freshMeta();
  assert.equal(store.recordRun(m, S, r), true);
  assert.equal(store.recordRun(m, S, r), false);
  store.clearRun();
  const back = store.loadMeta();
  assert.equal(back.finished, 1);
  assert.equal(back.best['career/normal'].score, r.score);
  assert.equal(back.endings[r.ending.id], 1);
});

test('damaged records and settings become defaults, and shredding removes every key', () => {
  for (const junk of ['', '{', 'null', '[]', '7', '{"v":1,"best":5,"achievements":[],"music":"loud"}']) {
    disk.set('margin-mustard/records', junk);
    disk.set('margin-mustard/settings', junk);
    assert.equal(store.loadMeta().v, 1);
    assert.equal(store.loadSettings().music, 0.5);
  }
  store.shredEverything();
  assert.equal(disk.size, 0);
});

test('storage that throws does not throw at the player', () => {
  const real = globalThis.localStorage;
  globalThis.localStorage = { getItem() { throw new Error('no'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('no'); } };
  assert.equal(store.loadRun(), null);
  assert.equal(store.saveRun(run('idle', { maxT: 5 })), false);
  assert.equal(store.loadSettings().sfx, 0.7);
  store.clearRun();
  globalThis.localStorage = real;
});

test('best scores keep the quarters and valuation of the company that earned them', () => {
  const S = run('idle', { seed: 31 });
  const r = result(S);
  const m = store.freshMeta();
  assert.equal(store.recordRun(m, S, { ...r, score: 12000, quarters: 8, valuation: 20000, conscience: 70 }), true);
  const later = { ...S, seed0: S.seed0 + 1, tick: S.tick + 1 };
  assert.equal(store.recordRun(m, later, { ...r, score: 9000, quarters: 18, valuation: 40000, conscience: 95 }), false);
  assert.deepEqual(m.best['career/normal'], { score: 12000, quarters: 8, valuation: 20000, conscience: 70 });
  const bestRun = { ...later, tick: later.tick + 1 };
  assert.equal(store.recordRun(m, bestRun, { ...r, score: 13000, quarters: 11, valuation: 30000, conscience: 60 }), true);
  assert.deepEqual(m.best['career/normal'], { score: 13000, quarters: 11, valuation: 30000, conscience: 60 });
});

test('a newer malformed record does not hide or overwrite the intact native mirror', () => {
  const nativeDisk = new Map();
  globalThis.window = {
    AndroidBridge: {
      loadRecord: (k) => nativeDisk.get(k) || '',
      saveRecord: (k, v) => { nativeDisk.set(k, v); return true; },
      clearRecord: (k) => { nativeDisk.delete(k); },
    },
  };
  try {
    const m = store.freshMeta();
    m.founded = 4; m.floated = 2; m.best['career/normal'] = { score: 5000, quarters: 8, valuation: 12000, conscience: 80 };
    store.saveMeta(m);
    store.saveSettings({ v: 1, music: 0.2, sfx: 0.4, muted: false, haptics: false, motion: 'full' });
    const now = Date.now() + 10000;
    for (const [key, bad] of [['margin-mustard/records', '{"v":1}'], ['margin-mustard/settings', '7']]) {
      disk.set(key, bad);
      disk.set(key + '@', String(now));
    }
    assert.equal(store.loadMeta().founded, 4);
    assert.equal(store.loadMeta().best['career/normal'].score, 5000);
    assert.equal(store.loadSettings().music, 0.2);
    assert.equal(store.loadSettings().motion, 'full');
  } finally {
    store.shredEverything();
    delete globalThis.window;
    disk.clear();
  }
});

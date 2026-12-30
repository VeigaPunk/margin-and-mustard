// Boot, the clock, and the wiring between simulation, pictures, sound and paper.
import { DT, DIVISIONS } from './data/balance.js';
import { ACHIEVEMENTS } from './data/achievements.js';
import { POLICIES, UPGRADES } from './data/actions.js';
import { newState, step, act, choose, finishReview, adopt, openDilemma } from './sim/engine.js';
import { mods, rates, attention } from './sim/model.js';
import { result } from './sim/score.js';
import { drawScene, sizeCanvas, resetScenes } from './render/scenes.js';
import { AudioEngine } from './audio.js';
import { haptic, exitApp, keepAwake, otherAudioPlaying } from './bridge.js';
import * as store from './persistence.js';
import { h, put, flag, attr, cash } from './ui/dom.js';
import { icon } from './render/icons.js';
import { initModals, modalOpen, modalBack, closeAll, topModal } from './ui/modals.js';
import { initToasts, toast, floater, holdToasts } from './ui/toast.js';
import { buildHud, updateHud } from './ui/hud.js';
import { buildPanel, updatePanel } from './ui/panel.js';
import { renderTitle } from './ui/title.js';
import * as sheets from './ui/sheets.js';

const $ = (id) => document.getElementById(id);
const DEBUG = new URLSearchParams(location.search).has('debug');
const audio = new AudioEngine();
const media = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

const G = {
  S: null, saved: null, meta: store.loadMeta(), settings: store.loadSettings(),
  tab: 0, speed: 1, paused: false, live: false, skipTutorial: false,

  still() { return this.settings.motion === 'reduced' || (this.settings.motion === 'auto' && media.matches); },
  sound(name) { audio.play(name); },
  buzz(kind) { if (this.settings.haptics) haptic(kind); },

  setTab(i) {
    if (i === this.tab && ui.panel) { ui.scroll.scrollTo({ top: 0, behavior: this.still() ? 'auto' : 'smooth' }); return; }
    this.tab = i;
    this.sound('tab');
    showPanel();
  },
  setSpeed(n) { this.speed = n; this.paused = false; this.sound('tap'); this.buzz('tap'); render(); },
  setPaused(v) { this.paused = v; render(); },
  togglePause() { this.paused = !this.paused; this.sound('tap'); this.buzz('tap'); if (this.paused) save(); render(); },
  dismissTutorial() { this.skipTutorial = true; render(); },

  order(id, el) {
    const emit = [];
    const res = act(this.S, id, emit);
    if (!res.ok) { this.deny(res.why, el); return; }
    if (POLICIES[id]) { this.sound(res.on ? 'on' : 'off'); this.buzz(res.on ? 'heavy' : 'tap'); if (res.on) stampRow(el); }
    else {
      this.sound(UPGRADES[id] ? 'invest' : id === 'bribe' ? 'on' : 'buy');
      this.buzz('confirm');
      pulse(el, 'bought');
    }
    handle(emit);
    render();
    saveSoon();
  },
  deny(why, el) { toast(why, 'deny', 2600); this.sound('deny'); this.buzz('error'); pulse(el, 'shake'); },

  explain(key) { this.sound('tap'); sheets.whySheet(this, key); },
  openMenu() { if (topModal() && topModal().id === 'menu') return; this.sound('tap'); save(); sheets.menuSheet(this); },
  openGuide() { sheets.guideSheet(); },
  openRecords() { sheets.recordsSheet(this); },
  openSettings() { sheets.settingsSheet(this); },
  openCharter() { sheets.charterSheet(this); },

  // ---- runs ----
  found(opts) {
    const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    store.clearRun();
    this.meta.founded++;
    store.saveMeta(this.meta);
    this.enter(newState({ ...opts, seed }));
    this.sound('on');
  },
  continueRun() { if (this.saved) this.enter(this.saved); this.sound('tab'); },
  enter(S) {
    closeAll();
    this.S = S;
    this.saved = S;
    this.live = false;
    this.paused = false;
    this.speed = 1;
    this.tab = 0;
    this.skipTutorial = false;
    acc = 0;
    resetScenes();
    $('title').hidden = true;
    $('app').hidden = false;
    showPanel();
    this.live = true;
    save();
    phase();
  },
  toTitle(ended) {
    if (!ended) save();
    else if (this.S && this.S.phase === 'over') { store.clearRun(); }
    closeAll();
    this.S = null;
    this.saved = ended ? null : store.loadRun();
    this.live = false;
    keepAwake(false);
    $('app').hidden = true;
    $('title').hidden = false;
    renderTitle(this, $('title'));
  },
  decide(i) {
    const emit = [];
    const said = choose(this.S, i, emit);
    this.sound('on');
    this.buzz('confirm');
    handle(emit);
    render();
    save();
    return said;
  },
  reviewDone() { const emit = []; finishReview(this.S, emit); handle(emit); save(); phase(); },
  adoptResolution(id) { const emit = []; adopt(this.S, id, emit); this.sound('on'); this.buzz('confirm'); handle(emit); save(); render(); phase(); },

  crossed(key, level) {
    const line = {
      scrutiny: ['', 'Scrutiny has passed 50. It is now eating trust.', 'Scrutiny is above 80. An inquiry comes at 100.'],
      board: ['', 'Board pressure has passed 50.', 'The board is reaching for its pen. A warning comes at 100.'],
      trust: ['', 'Trust is below 50. Customers are thinning out.', 'Trust is below 25. At zero you lose the licence.'],
    }[key][level];
    toast(line, 'bad', 3600);
    this.sound('bad');
    this.buzz('heavy');
  },
  musicTouched() { musicOptOut = true; audio.yieldMusic(false); },
  applySettings() {
    sceneDirty = true;
    store.saveSettings(this.settings);
    audio.configure(this.settings);
    document.body.classList.toggle('still', this.still());
  },
  shred() {
    store.shredEverything();
    this.meta = store.freshMeta();
    this.settings = store.freshSettings();
    this.S = null;
    this.applySettings();
    this.toTitle(true);
    toast('Everything has been shredded. What was everything?', 'good');
  },
  exit() { if (!exitApp()) toast('The door is only fitted in the Android version.', 'deny'); },
};

// ---- layout ----------------------------------------------------------------------------------

const ui = {};
function buildApp() {
  ui.hud = buildHud(G);
  ui.canvas = h('canvas', { class: 'scene', role: 'img' });
  ui.buffs = h('div', { class: 'buffs' });
  ui.plate = h('div', { class: 'plate' });
  ui.pausedNote = h('button', { type: 'button', class: 'paused-note', hidden: true, 'data-ui': 'unpause', onclick: () => G.setPaused(false) }, 'Paused. You may still sign things. Tap to resume.');
  ui.ticker = h('button', { type: 'button', class: 'ticker', 'data-ui': 'ticker', 'aria-label': 'Open the corporate record', onclick: () => { G.sound('tap'); sheets.logSheet(G); } }, h('span', { class: 'tick-when' }), h('span', { class: 'tick-text' }), icon('chevron'));
  ui.sidelog = h('ol', { class: 'sidelog log', 'aria-label': 'Corporate record' });
  ui.scroll = h('div', { class: 'scroll', tabindex: '-1' });
  ui.tabs = DIVISIONS.map((d, i) => {
    const t = { val: h('small'), badge: h('em', { class: 'badge', hidden: true, text: '!' }) };
    t.el = h('button', { type: 'button', role: 'tab', class: 'tab', 'data-tab': String(i), onclick: () => { G.setTab(i); G.buzz('tap'); } }, h('span', { class: 'no', text: d.no }), h('span', { class: 'tname', text: d.short }), t.val, t.badge);
    return t;
  });
  $('app').replaceChildren(ui.hud.root,
    h('div', { class: 'stage' },
      h('div', { class: 'view' }, h('div', { class: 'scenebox' }, ui.canvas, h('div', { class: 'caption' }, ui.plate, ui.buffs), ui.pausedNote), ui.ticker, ui.sidelog), ui.scroll),
    h('nav', { class: 'tabs', role: 'tablist', 'aria-label': 'Divisions' }, ui.tabs.map((t) => t.el)));
}

function showPanel() {
  const d = DIVISIONS[G.tab];
  ui.panel = buildPanel(G, G.tab);
  ui.scroll.replaceChildren(ui.panel.el);
  ui.scroll.scrollTop = 0;
  ui.plate.textContent = d.name;
  ui.canvas.setAttribute('aria-label', `Illustration of ${d.name}`);
  ui.tabs.forEach((t, i) => { t.el.classList.toggle('active', i === G.tab); t.el.setAttribute('aria-selected', String(i === G.tab)); });
  render();
  frameScene(0, true);
}

function render() {
  sceneDirty = true;
  const S = G.S;
  if (!S || !ui.panel) return;
  const m = mods(S);
  const r = rates(S, m);
  ui.r = r;
  updateHud(G, ui.hud, r);
  updatePanel(G, ui.panel, r, m);
  const att = attention(S, r);
  const vals = [`${Math.floor(S.feed)} feed`, `${Math.floor(S.patties)} patties`, `${r.sell.toFixed(1)}/s sold`, `${Math.round(S.board)}% board`];
  ui.tabs.forEach((t, i) => {
    put(t.val, vals[i]);
    const lv = att[i].length ? att[i][0].level : 0;
    t.badge.hidden = lv === 0;
    flag(t.badge, 'hot', lv === 2);
    attr(t.el, 'aria-label', `${DIVISIONS[i].name}, ${vals[i]}${lv ? ', needs attention' : ''}`);
  });
  const l = S.log[0];
  if (l && ui.lastLog !== l) {
    ui.lastLog = l;
    ui.ticker.children[0].textContent = `Q${l.q} D${l.d}`;
    ui.ticker.children[1].textContent = l.text;
    ui.ticker.setAttribute('aria-label', `Latest record, Q${l.q} D${l.d}: ${l.text}. Open the corporate record.`);
    ui.ticker.className = `ticker k-${l.kind}`;
    pulse(ui.ticker, 'fresh');
    ui.sidelog.replaceChildren(...S.log.slice(1, 14).map((x) => h('li', { class: `k-${x.kind}` }, h('span', { class: 'when', text: `Q${x.q} D${x.d}` }), h('span', { text: x.text }))));
  }
  const timed = [...new Map(S.buffs.filter((b) => b.left > 0).map((b) => [b.label, b])).values()].slice(0, 2);
  const key = timed.map((b) => b.label + Math.ceil(b.left)).join('|');
  if (ui.buffKey !== key) {
    ui.buffKey = key;
    ui.buffs.replaceChildren(...timed.map((b) => h('span', { text: `${b.label} ${Math.ceil(b.left)}s` })));
  }
  ui.pausedNote.hidden = !G.paused;
  audio.tension = Math.max(S.scrutiny, S.board, (60 - S.trust) * 1.4, S.overdraft > 0 ? 90 : 0) / 100;
}

function pulse(el, cls) {
  if (!el) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 700);
}
function stampRow(el) { pulse(el, 'stamped'); }

// ---- events out of the simulation ------------------------------------------------------------

function handle(emit) {
  for (const e of emit) {
    if (e.cash && Math.abs(e.cash) >= 1) floater(ui.hud.cashBox, `${e.cash > 0 ? '+' : ''}${cash(e.cash)}`, e.cash > 0);
    if (e.type === 'bad') { toast(e.text, 'bad', 4600); G.sound('bad'); G.buzz('heavy'); render(); }
    else if (e.type === 'news') { toast(e.text, 'news', 3400); G.sound('news'); }
    else if (e.type === 'quarter') { G.sound('bell'); G.buzz('success'); }
    else if (e.type === 'dilemma') { G.sound('dilemma'); G.buzz('confirm'); }
    else if (e.type === 'over') { G.sound(e.how === 'floated' ? 'win' : 'lose'); G.buzz('heavy'); }
  }
  checkAwards();
}

// Commendations wait their turn: they are pinned up once no sheet is covering the desk.
const pinned = [];
function pinUp() {
  if (modalOpen() || !pinned.length || (G.S && G.S.phase !== 'run')) return;
  for (const name of pinned.splice(0, 3)) toast(`Commendation: ${name}`, 'award', 4200);
  G.sound('achievement');
  G.buzz('success');
}
function award(list) {
  for (const a of list) {
    G.meta.achievements[a.id] = Date.now();
    pinned.push(a.name);
  }
  pinUp();
  if (list.length) store.saveMeta(G.meta);
}
function checkAwards() {
  const S = G.S;
  if (!S) return;
  award(ACHIEVEMENTS.filter((a) => a.when && !G.meta.achievements[a.id] && a.when(S)));
}

// Opens whatever sheet the simulation is waiting on.
function phase() {
  const S = G.S;
  if (!S || modalOpen()) return;
  if (S.phase === 'dilemma') sheets.dilemmaSheet(G);
  else if (S.phase === 'review') sheets.reviewSheet(G);
  else if (S.phase === 'resolution') sheets.resolutionSheet(G);
  else if (S.phase === 'over') {
    const r = result(S);
    const best = store.recordRun(G.meta, S, r);
    award(ACHIEVEMENTS.filter((a) => a.end && !G.meta.achievements[a.id] && a.end(r)));
    sheets.overSheet(G, r, best);
  }
}

// ---- saving ----------------------------------------------------------------------------------

let dirtyAt = 0;
function save() { dirtyAt = 0; if (G.S) store.saveRun(G.S); }
function saveSoon() { if (!dirtyAt) dirtyAt = performance.now() + 600; }

// ---- the clock -------------------------------------------------------------------------------

let last = 0;
let acc = 0;
let uiClock = 0;
let saveClock = 0;
let awardClock = 0;
let drawAt = 0;
let sceneT = 0;
let sceneDirty = true;

// Measuring the canvas forces layout, so it is only done when its box may have changed.
let measure = true;
function frameScene(dt, force) {
  if (force) sceneDirty = true;
  if (!G.S || !ui.r) return;
  if (force || measure || !ui.canvas.width) { sizeCanvas(ui.canvas); measure = false; }
  drawScene(ui.canvas, G.tab, G.S, ui.r, sceneT, dt, G.still());
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.25, (now - last) / 1000 || 0);
  last = now;
  const S = G.S;
  if (!S || document.hidden) return;
  const running = S.phase === 'run' && !G.paused && !modalOpen();
  audio.playing = running;
  keepAwake(running);
  if (running) {
    acc += dt * G.speed;
    const emit = [];
    while (acc >= DT && S.phase === 'run') { acc -= DT; step(S, emit); }
    if (emit.length) { handle(emit); render(); }
    if (S.phase !== 'run') { acc = 0; render(); save(); phase(); }
    saveClock += dt;
    if (saveClock > 4) { saveClock = 0; save(); }
    awardClock += dt;
    if (awardClock > 1) { awardClock = 0; checkAwards(); }
    uiClock += dt;
    if (uiClock > 0.2) { uiClock = 0; render(); }
    sceneT += dt * (0.7 + G.speed * 0.3);
  } else if (!modalOpen() && S.phase !== 'run') phase();
  if (dirtyAt && now > dirtyAt) save();
  // Thirty pictures a second is plenty for a farm.
  if ((running || sceneDirty) && now - drawAt > 31 && !(modalOpen() && drawAt)) {
    const d = Math.min(0.1, (now - drawAt) / 1000);
    drawAt = now;
    frameScene(running ? d : 0);
    sceneDirty = false;
  }
}

// ---- the shell -------------------------------------------------------------------------------

function background() {
  if (G.S) { if (G.S.phase === 'run') G.paused = true; save(); render(); }
  keepAwake(false);
  audio.suspend();
}
function foreground() { last = performance.now(); acc = 0; syncMusicYield(); audio.resume(); }

// Returns true when handled. Called by the Android Back button and by Escape.
function back() {
  const m = modalBack();
  if (m) return true;
  if (G.S) { G.openMenu(); return true; }
  sheets.exitSheet(G);
  return true;
}
window.MarginMustard = { back, pause: background, resume: foreground };

document.addEventListener('visibilitychange', () => (document.hidden ? background() : foreground()));
window.addEventListener('pagehide', () => save());
document.addEventListener('contextmenu', (e) => e.preventDefault());
// The first touch starts the sound. While another app has music or a podcast on, the score stays out of its way
// and comes back when that music stops (unless the player has just turned ours up by hand).
// Android counts our own sound as music that is playing, so there we ask only while ours is silent: before the first
// touch and on the way back from the background. The iPhone's answer leaves our sound out.
let musicOptOut = false;
const canTellMusic = () => !!window.__mmSetOtherAudio || !audio.ctx || !audio.wantRun;
function syncMusicYield() {
  if (!canTellMusic()) return;
  const other = otherAudioPlaying();
  if (!other) {
    musicOptOut = false;
    if (audio.yielding) audio.yieldMusic(false);
  } else if (!musicOptOut && !audio.yielding) {
    const first = !audio.ctx;
    audio.yieldMusic(true);
    if (first) setTimeout(() => toast('Your own music is playing, so ours is staying off. Sound effects remain.', 'news', 4200), 600);
  }
}
function wake() {
  syncMusicYield();
  audio.unlock();
}
document.addEventListener('pointerdown', wake, { capture: true, passive: true });
document.addEventListener('keydown', (e) => {
  wake();
  if (e.key === 'Escape') { e.preventDefault(); back(); return; }
  if (!G.S || modalOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[1-4]$/.test(e.key)) G.setTab(Number(e.key) - 1);
  else if (e.key.toLowerCase() === 'p') G.togglePause();
});
window.addEventListener('resize', () => frameScene(0, true));
if (media.addEventListener) media.addEventListener('change', () => G.applySettings());

initModals($('modals'), () => { document.body.classList.toggle('sheeted', modalOpen()); holdToasts(modalOpen()); $('app').inert = modalOpen(); $('title').inert = modalOpen(); setTimeout(pinUp, 350); });
initToasts($('toasts'));
buildApp();
if (window.ResizeObserver) new ResizeObserver(() => { measure = true; }).observe(ui.canvas);
else setInterval(() => { measure = true; }, 1000);
G.applySettings();
G.saved = store.loadRun();
renderTitle(G, $('title'));
$('title').hidden = false;
if (document.fonts && document.fonts.load) Promise.all(['600 12px Franklin', '700 15px Caslon', 'italic 400 13px Caslon'].map((f) => document.fonts.load(f))).then(() => frameScene(0, true)).catch(() => {});
window.__mmReady = true;
requestAnimationFrame(frame);

if (DEBUG) {
  window.__mm = {
    G, audio, store, render, phase, handle,
    dilemma(id) { closeAll(); const e = []; openDilemma(G.S, id, e); render(); phase(); },
    advance(seconds) { const e = []; for (let i = 0; i < seconds / DT && G.S.phase === 'run'; i++) step(G.S, e); handle(e); render(); phase(); },
    endQuarter() { closeAll(); G.S.dilemmaAt = 1e9; G.S.queue = []; G.S.dilemma = null; if (G.S.phase === 'dilemma') G.S.phase = 'run'; this.advance(130); },
    finish(how) { closeAll(); G.S.phase = 'over'; G.S.over = how; render(); phase(); },
  };
}

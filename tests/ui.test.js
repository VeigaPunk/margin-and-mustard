import test from 'node:test';
import assert from 'node:assert/strict';
import { cash, h } from '../app/src/main/assets/www/js/ui/dom.js';
import { initModals, modalOpen, modalBack, openModal, closeAll, topModal } from '../app/src/main/assets/www/js/ui/modals.js';
import { dilemmaSheet, reviewSheet, resolutionSheet, menuSheet } from '../app/src/main/assets/www/js/ui/sheets.js';
import { drawScene, resetScenes } from '../app/src/main/assets/www/js/render/scenes.js';
import { newState, choose, step, finishReview, adopt, openDilemma } from '../app/src/main/assets/www/js/sim/engine.js';
import { rates } from '../app/src/main/assets/www/js/sim/model.js';

test('cash never prints a negative zero', () => {
  assert.equal(cash(-0.7), '$0');
  assert.equal(cash(-0.999), '$0');
  assert.equal(cash(-1), '\u2212$1');
  assert.equal(cash(-1234.6), '\u2212$1,234');
  assert.equal(cash(1234.6), '$1,234');
  assert.equal(cash(0.7), '$0');
});

class FakeEl {
  constructor(tag, doc) {
    this.tag = tag.toLowerCase(); this.doc = doc; this.children = []; this.parentNode = null;
    this.attributes = {}; this.listeners = {}; this.inert = false; this.disabled = false; this.hidden = false;
    this.textContent = ''; this.className = '';
  }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === this.doc.root; }
  get offsetParent() { return this.isConnected && !this.hidden ? {} : null; }
  setAttribute(k, v) { this.attributes[k] = String(v); }
  getAttribute(k) { return this.attributes[k] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  fire(type, ev) { for (const fn of this.listeners[type] || []) fn(ev); }
  append(...kids) {
    for (const k of kids) {
      if (k === null || k === undefined || k === false) continue;
      if (Array.isArray(k)) { this.append(...k); continue; }
      const node = typeof k === 'string' ? Object.assign(new FakeEl('#text', this.doc), { textContent: k }) : k;
      if (node.parentNode) node.remove();
      node.parentNode = this; this.children.push(node);
    }
  }
  replaceChildren(...kids) { for (const c of this.children) c.parentNode = null; this.children = []; this.append(...kids); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((c) => c !== this); this.parentNode = null; }
  matches(sel) {
    if (sel.startsWith('[')) { const m = sel.match(/^\[([^=]+)=(?:"([^"]*)"|([^"\]]+))\]$/); return !!m && this.attributes[m[1]] === (m[2] ?? m[3]); }
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    return this.tag === sel.toLowerCase();
  }
  querySelectorAll(sel) {
    const sels = sel.split(',').map((s) => s.trim()); const out = [];
    const walk = (n) => { for (const c of n.children) if (c.tag !== '#text') { if (sels.some((s) => c.matches(s))) out.push(c); walk(c); } };
    walk(this); return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  focus() {
    for (let p = this; p; p = p.parentNode) if (p.inert) return;
    this.doc.activeElement = this; this.doc.focusLog.push(this);
  }
}

function fakeDocument() {
  const doc = { activeElement: null, focusLog: [] };
  doc.createElement = (tag) => new FakeEl(tag, doc);
  doc.root = new FakeEl('root', doc);
  doc.body = new FakeEl('body', doc);
  doc.root.append(doc.body);
  return doc;
}

test('stacked modals isolate lower sheets and trap Tab, including from the heading and summary', () => {
  const realDoc = globalThis.document;
  const doc = fakeDocument();
  globalThis.document = doc;
  try {
    const app = new FakeEl('div', doc);
    const modals = new FakeEl('div', doc);
    doc.body.append(app, modals);
    initModals(modals, () => { app.inert = modalOpen(); });

    const launcher = new FakeEl('button', doc);
    app.append(launcher);
    launcher.focus();

    const m1Btn = new FakeEl('button', doc);
    const m1 = openModal({ id: 'menu', title: 'Menu', body: [m1Btn], actions: [{ label: 'Back to work', id: 'resume', run: () => {} }] });
    assert.equal(m1.wrap.inert, false);
    assert.equal(m1.wrap.getAttribute('aria-hidden'), 'false');
    assert.equal(app.inert, true);

    m1Btn.focus();
    const summary = h('summary', { text: 'Resolutions in force' });
    const middle = h('button', { type: 'button' }, 'Middle');
    const m2 = openModal({ id: 'guide', title: 'Field guide', body: [summary, middle], actions: [{ label: 'Close', id: 'close', run: () => {} }] });
    const last = m2.wrap.querySelector('[data-ui]') || m2.wrap.querySelectorAll('button').pop();
    const heading = m2.sheet.querySelector('h2');
    assert.equal(doc.activeElement, heading);
    assert.equal(m1.wrap.inert, true);
    assert.equal(m1.wrap.getAttribute('aria-hidden'), 'true');

    const tab = (shiftKey) => { let prevented = false; m2.wrap.fire('keydown', { key: 'Tab', shiftKey, preventDefault() { prevented = true; } }); assert.equal(prevented, true); };
    tab(true);
    assert.equal(doc.activeElement, last, 'Shift+Tab from heading wraps to last control');
    m1Btn.focus();
    assert.equal(doc.activeElement, last, 'inert lower sheet cannot take focus');

    summary.focus();
    tab(true);
    assert.equal(doc.activeElement, last, 'Shift+Tab from first control (summary) wraps to last');
    last.focus();
    tab(false);
    assert.equal(doc.activeElement, summary, 'Tab from last wraps to summary');

    m2.close();
    assert.equal(m1.wrap.inert, false);
    assert.equal(m1.wrap.getAttribute('aria-hidden'), 'false');
    assert.equal(doc.activeElement, m1Btn, 'focus returns to the button in the uncovered sheet');
    m1.close();
    assert.equal(app.inert, false);
    assert.equal(doc.activeElement, launcher, 'focus returns to the launcher once the app is no longer inert');
  } finally {
    closeAll();
    globalThis.document = realDoc;
  }
});

test('dilemma, review and resolution sheets reach the company menu on screen without deciding', () => {
  const realDoc = globalThis.document;
  const doc = fakeDocument();
  globalThis.document = doc;
  try {
    const modals = new FakeEl('div', doc);
    doc.body.append(modals);
    initModals(modals, () => {});

    const makeG = (S) => ({
      S, paused: false,
      sound() {}, buzz() {},
      setPaused(v) { this.paused = v; },
      openMenu() { menuSheet(this); },
      decide(i) { return choose(this.S, i, []); },
      reviewDone() { finishReview(this.S, []); },
      adoptResolution(id) { adopt(this.S, id); },
      toTitle() { closeAll(); this.S = null; },
    });
    const footerButtons = (m) => m.sheet.querySelector('footer').querySelectorAll('button').map((b) => b.getAttribute('data-ui'));

    // Dilemma: Menu opens the company menu over it, and a decision replaces Menu with Carry on.
    const S1 = newState({ seed: 11 });
    Object.assign(S1, { cash: 100000, feed: 500, patties: 500, cattle: 500 });
    openDilemma(S1, 'columnist', []);
    dilemmaSheet(makeG(S1));
    const dSheet = topModal();
    assert.deepEqual(footerButtons(dSheet), ['sheet-menu']);
    dSheet.sheet.querySelector('[data-ui="sheet-menu"]').fire('click');
    assert.equal(topModal().id, 'menu');
    assert.equal(S1.phase, 'dilemma', 'opening the menu did not decide the dilemma');
    modalBack();
    assert.equal(topModal(), dSheet);
    topModal().sheet.querySelector('[data-ui="choice0"]').fire('click');
    assert.deepEqual(footerButtons(topModal()), ['carry'], 'Menu is replaced once a dilemma is decided');

    // Review: Menu reaches the menu before advancing to resolutions.
    const S2 = newState({ seed: 12 });
    S2.dilemmaAt = 1e9; S2.ambientAt = 1e9;
    while (S2.phase === 'run') step(S2, []);
    assert.equal(S2.phase, 'review');
    reviewSheet(makeG(S2));
    const rSheet = topModal();
    assert.deepEqual(footerButtons(rSheet), ['sheet-menu', 'next']);
    rSheet.sheet.querySelector('[data-ui="sheet-menu"]').fire('click');
    assert.equal(topModal().id, 'menu');
    modalBack();
    assert.equal(topModal(), rSheet);
    assert.equal(S2.phase, 'review');
    closeAll();

    // Resolution: Menu is available while Adopt is still disabled, and leaves Adopt disabled.
    finishReview(S2, []);
    assert.equal(S2.phase, 'resolution');
    resolutionSheet(makeG(S2));
    const resSheet = topModal();
    assert.deepEqual(footerButtons(resSheet), ['sheet-menu', 'adopt']);
    resSheet.sheet.querySelector('[data-ui="sheet-menu"]').fire('click');
    assert.equal(topModal().id, 'menu');
    modalBack();
    assert.equal(topModal(), resSheet);
    assert.equal(resSheet.sheet.querySelector('[data-ui="adopt"]').disabled, true);
    assert.deepEqual(S2.resolutions, []);
  } finally {
    closeAll();
    globalThis.document = realDoc;
  }
});

function drawCommands(index, S, r, dt, still, t = 20) {
  const calls = [];
  const ctx = new Proxy({}, {
    get(o, k) { if (k in o) return o[k]; return (o[k] = (...args) => calls.push([k, ...args])); },
    set(o, k, v) { o[k] = v; calls.push(['set', k, v]); return true; },
  });
  drawScene({ width: 600, height: 270, getContext: () => ctx }, index, S, r, t, dt, still);
  return calls;
}

test('reduced motion stills the factory line and counter queue', () => {
  const S = newState();
  S.patties = 80; S.pol.guards = true; S.up.line = 1;
  const r = rates(S);
  assert.ok(r.out > 0 && r.sell > 0);
  for (const index of [1, 2]) {
    resetScenes();
    drawCommands(index, S, r, 1000, true);
    const a = drawCommands(index, S, r, 0.5, true, 20);
    const b = drawCommands(index, S, r, 0.5, true, 40);
    assert.deepEqual(a, b, `scene ${index} changed while still`);
    resetScenes();
    const x = drawCommands(index, S, r, 0, false, 20);
    const y = drawCommands(index, S, r, 0.5, false, 40);
    assert.notDeepEqual(x, y, `scene ${index} did not move with full motion`);
  }
});

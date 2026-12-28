import { h, put, flag, attr, cash, perSec } from './dom.js';
import { icon } from '../render/icons.js';
import { METERS } from '../data/copy.js';
import { CHARTERS, SEASONS, CAREER_QUARTERS } from '../data/balance.js';
import { dayOf } from '../sim/model.js';

const WARN = { trust: (v) => (v < 25 ? 2 : v < 50 ? 1 : 0), scrutiny: (v) => (v >= 80 ? 2 : v > 50 ? 1 : 0), board: (v) => (v >= 80 ? 2 : v > 50 ? 1 : 0) };

export function buildHud(G) {
  const el = {};
  const speedBtn = (n) => {
    const b = h('button', { type: 'button', class: 'speed', 'aria-label': `${n} times speed`, 'aria-pressed': 'false', 'data-ui': `speed${n}`, onclick: () => G.setSpeed(n) }, `${n}\u00d7`);
    el[`s${n}`] = b;
    return b;
  };
  el.pause = h('button', { type: 'button', class: 'iconbtn', 'data-ui': 'pause', 'aria-pressed': 'false', 'aria-label': 'Pause', onclick: () => G.togglePause() }, icon('pause'));
  el.menu = h('button', { type: 'button', class: 'iconbtn', 'data-ui': 'menu', 'aria-label': 'Company menu', onclick: () => G.openMenu() }, icon('more'));
  el.quarter = h('strong');
  el.day = h('span');
  el.prog = h('i');
  el.cash = h('strong', { class: 'cash', 'aria-label': 'Operating cash' });
  el.cashBox = h('div', { class: 'cashbox' }, el.cash);
  el.profit = h('span', { class: 'profit' });
  el.target = h('span', { class: 'target' });
  el.meters = {};
  const meters = Object.keys(METERS).map((k) => {
    const m = { val: h('b'), bar: h('i'), dir: h('em'), warned: 0 };
    m.root = h('button', { type: 'button', class: `meter ${k}`, 'data-ui': `meter-${k}`, onclick: () => G.explain(k) },
      h('span', { class: 'mname', text: { trust: 'Trust', scrutiny: 'Scrutiny', board: 'Board' }[k] }),
      h('span', { class: 'mval' }, m.val, m.dir),
      h('span', { class: `mbar ${k === 'trust' ? '' : 'half'}` }, m.bar));
    el.meters[k] = m;
    return m.root;
  });
  el.root = h('header', { class: 'hud' },
    h('div', { class: 'hud-top' }, el.pause, h('div', { class: 'speeds', role: 'group', 'aria-label': 'Speed' }, speedBtn(1), speedBtn(2), speedBtn(4)),
      h('div', { class: 'clock' }, el.quarter, el.day), el.menu),
    h('div', { class: 'qbar', 'aria-hidden': 'true' }, el.prog),
    h('div', { class: 'money' }, el.cashBox, h('div', { class: 'rates' }, el.profit, el.target)),
    h('div', { class: 'meters' }, meters));
  return el;
}

export function updateHud(G, el, r) {
  const S = G.S;
  put(el.quarter, S.mode === 'career' ? `Q${S.q + 1} of ${CAREER_QUARTERS}` : `Quarter ${S.q + 1}`);
  put(el.day, `${SEASONS[S.q % 4].name}, day ${dayOf(S)}`);
  el.prog.style.transform = `scaleX(${Math.min(1, S.qt / 120).toFixed(4)})`;
  put(el.cash, cash(S.cash));
  flag(el.cash, 'neg', S.cash < 0);
  const ok = r.reported >= r.target;
  put(el.profit, S.overdraft > 0 ? `Overdrawn. ${Math.ceil(S.overdraft)}s to fix it` : `${perSec(r.profit)}/s profit`);
  flag(el.profit, 'neg', r.profit < 0 || S.overdraft > 0);
  put(el.target, `${ok ? '\u2713' : '\u2717'} target $${r.target.toFixed(2)}/s`);
  flag(el.target, 'miss', !ok);
  const flows = { trust: r.trustParts, scrutiny: r.scrutinyParts, board: r.boardParts };
  for (const k in el.meters) {
    const m = el.meters[k];
    const v = S[k];
    const net = flows[k].reduce((a, p) => a + p[1], 0);
    const moving = Math.abs(net) > 0.004 && !(v <= 0 && net < 0) && !(v >= 100 && net > 0);
    put(m.val, `${Math.round(v)}%`);
    put(m.dir, moving ? (net > 0 ? '\u25b2' : '\u25bc') : '');
    const bad = moving && (k === 'trust' ? net < 0 : net > 0);
    flag(m.dir, 'bad', bad);
    m.bar.style.transform = `scaleX(${(v / 100).toFixed(3)})`;
    const w = WARN[k](v);
    flag(m.root, 'warn', w === 1);
    flag(m.root, 'alarm', w === 2);
    if (w > m.warned && G.live) {
      m.root.classList.remove('flash');
      void m.root.offsetWidth;
      m.root.classList.add('flash');
      G.crossed(k, w);
    }
    m.warned = w;
    attr(m.root, 'aria-label', `${METERS[k].name} ${Math.round(v)} percent${moving ? (net > 0 ? ', rising' : ', falling') : ''}. Show why.`);
  }
  for (const n of [1, 2, 4]) { flag(el[`s${n}`], 'on', G.speed === n && !G.paused); attr(el[`s${n}`], 'aria-pressed', String(G.speed === n)); }
  flag(el.pause, 'on', G.paused);
  attr(el.pause, 'aria-pressed', String(G.paused));
  attr(el.pause, 'aria-label', G.paused ? 'Resume' : 'Pause');
}
export const strikesText = (S) => `${S.warnings} of ${CHARTERS[S.charter].strikes}`;

// One division at a time: note, figures, then the ledger of orders, works and red policies.
import { h, put, flag, attr, $$, cash, perSec, signed } from './dom.js';
import { icon } from '../render/icons.js';
import { DIVISIONS } from '../data/balance.js';
import { ACTIONS, UPGRADES, UPGRADE_MAX, POLICIES, ACTION_IDS, UPGRADE_IDS, POLICY_IDS } from '../data/actions.js';
import { DIVISION_NOTES, TUTORIAL } from '../data/copy.js';
import { cost, blocked, attention } from '../sim/model.js';
import { strikesText } from './hud.js';

const STATS = [
  [
    ['Feed', (S) => $$(S.feed), (S, r) => { const n = r.yield - r.breed * 2 - r.out * 0.65; return `${signed(n)}/s`; }, (S) => S.feed < 12],
    ['Cattle', (S) => $$(S.cattle), (S, r) => `room for ${r.herdCap}`, (S) => S.cattle < 5],
    ['Soil', (S) => `${Math.round(S.soil)}%`, (S, r) => `yield ${r.yield.toFixed(1)}/s`, (S) => S.soil < 35],
  ],
  [
    ['Patties', (S) => $$(S.patties), (S, r) => `room for ${r.storeCap}`, (S) => S.patties < 4],
    ['Output', (S, r) => `${r.out.toFixed(2)}/s`, (S, r) => (r.starved ? 'needs cattle' : `line at ${Math.round((r.out / Math.max(0.01, r.lineCap)) * 100)}%`), (S, r) => r.starved],
    ['Disease', (S) => `${Math.round(S.disease)}%`, () => 'outbreak at 70', (S) => S.disease > 45],
  ],
  [
    ['Demand', (S, r) => `${r.demand.toFixed(2)}/s`, (S, r) => (r.limit === 'demand' ? 'the limit' : 'customers'), (S, r) => r.limit === 'demand', true],
    ['Service', (S, r) => `${r.service.toFixed(2)}/s`, (S, r) => (r.limit === 'service' ? 'the limit' : 'counter speed'), (S, r) => r.limit === 'service', true],
    ['Stock', (S) => $$(S.patties), (S, r) => (r.limit === 'stock' ? 'the limit' : 'patties'), (S, r) => r.limit === 'stock', true],
    ['Morale', (S) => `${Math.round(S.morale)}%`, (S, r) => `$${r.price.toFixed(2)} each`, (S) => S.morale < 40],
  ],
  [
    ['Debt', (S) => cash(S.debt), (S, r) => (S.debt > 0 ? `${perSec(-r.interest)}/s` : 'none owed'), (S) => S.debt > 900],
    ['Warnings', (S) => strikesText(S), () => 'formal', (S) => S.warnings > 0],
    ['Unpaid', (S) => cash(S.arrears), (S) => (S.arrears > 1 ? 'invoices' : 'settled'), (S) => S.arrears > 90],
    ['Memos', (S) => String(S.memos), (S) => (S.memos ? 'in a drawer' : 'on file'), (S) => S.memos > 0],
  ],
];

function row(G, id, kind, def) {
  const r = { id, kind };
  r.price = h('span', { class: 'price' });
  r.name = h('span', { class: 'rname', text: def.name });
  const isPolicy = kind === 'policy';
  r.desc = isPolicy
    ? h('span', { class: 'rdesc' }, h('span', { class: 'pro', text: def.up }), h('span', { class: 'con', text: def.down }))
    : h('span', { class: 'rdesc', text: def.desc });
  if (kind === 'upgrade') {
    r.pips = Array.from({ length: UPGRADE_MAX }, () => h('i'));
    r.pipBox = h('span', { class: 'pips', 'aria-hidden': 'true' }, r.pips);
  }
  if (isPolicy) r.sw = h('span', { class: 'switch', 'aria-hidden': 'true' }, h('i'));
  r.el = h('button', {
    type: 'button', class: `row ${kind} ${def.dirty ? 'dirty' : ''} ${def.clean ? 'clean' : ''}`, 'data-act': id,
    role: isPolicy ? 'switch' : undefined, onclick: () => G.order(id, r.el),
  },
  h('span', { class: 'gutter' }, icon(def.icon)),
  h('span', { class: 'rmain' }, r.name, r.desc, r.pipBox || null),
  isPolicy ? h('span', { class: 'rside' }, r.sw, r.price) : h('span', { class: 'rside' }, r.price));
  return r;
}

export function buildPanel(G, index) {
  const P = { index, rows: [], stats: [] };
  P.note = h('p', { class: 'note' });
  const figs = STATS[index].map(([name, val, sub, warn, neutral]) => {
    const s = { val, sub, warn, v: h('b'), s: h('small'), neutral };
    s.root = h('div', { class: 'fig' }, h('span', { text: name }), s.v, s.s);
    P.stats.push(s);
    return s.root;
  });
  const group = (title, hint, ids, kind, table) => h('section', { class: `group ${kind}s` },
    h('h3', null, h('span', { text: title }), h('small', { text: hint })),
    ids.filter((id) => table[id].div === index).map((id) => { const r = row(G, id, kind, table[id]); P.rows.push(r); return r.el; }));
  P.check = h('section', { class: 'checklist', hidden: true });
  P.el = h('div', { class: 'panel', role: 'tabpanel', 'aria-label': DIVISIONS[index].name },
    P.check, h('div', { class: 'figs' }, figs), P.note,
    h('div', { class: 'groups' },
      group('Day orders', 'Immediate', ACTION_IDS, 'action', ACTIONS),
      group('Capital works', 'Permanent', UPGRADE_IDS, 'upgrade', UPGRADES),
      group('Red policies', 'Help now, hurt later', POLICY_IDS, 'policy', POLICIES)));
  P.checkKey = '';
  return P;
}

function updateChecklist(G, P) {
  const S = G.S;
  const show = S.q === 0 && S.tutorial.length < TUTORIAL.length && !G.skipTutorial;
  const next = show ? TUTORIAL.find((t) => !S.tutorial.includes(t.id)) : null;
  const key = show ? `${S.tutorial.length}/${next.id}/${G.tab}` : '';
  if (key === P.checkKey) return next;
  P.checkKey = key;
  P.check.hidden = !show;
  for (const r of P.rows) { r.el.classList.toggle('coached', !!next && next.id === r.id); }
  if (!show) return null;
  const here = next.tab === P.index;
  const n = TUTORIAL.indexOf(next);
  P.check.replaceChildren(
    h('h3', null, h('span', { text: `Your first quarter: task ${n + 1} of ${TUTORIAL.length}` }), h('button', { type: 'button', class: 'linkbtn', 'data-ui': 'skip-tutorial', onclick: () => G.dismissTutorial() }, 'Dismiss')),
    h('ol', null, TUTORIAL.map((t) => { const done = S.tutorial.includes(t.id); return h('li', { class: done ? 'done' : t === next ? 'next' : '', 'aria-label': `${t.text}${done ? ', done' : ''}` }); })),
    h('div', { class: 'coach' }, h('span', null, h('b', { text: `${next.text}. ` }), next.coach),
      here ? null : h('button', { type: 'button', class: 'btn small', 'data-ui': 'goto', onclick: () => G.setTab(next.tab) }, `Go to ${DIVISIONS[next.tab].name}`)));
  return next;
}

export function updatePanel(G, P, r, m) {
  const S = G.S;
  for (const s of P.stats) {
    put(s.v, s.val(S, r));
    put(s.s, s.sub(S, r));
    const w = s.warn(S, r);
    flag(s.root, s.neutral ? 'limit' : 'warn', w);
  }
  updateChecklist(G, P);
  const att = attention(S, r)[P.index][0];
  P.note.hidden = P.check.hidden === false && !(att && att.level > 0);
  put(P.note, att ? DIVISION_NOTES[P.index][att.note] : DIVISION_NOTES[P.index][0]);
  flag(P.note, 'warn', att && att.level > 0);
  for (const x of P.rows) {
    if (x.kind === 'policy') {
      const on = S.pol[x.id];
      flag(x.el, 'on', on);
      attr(x.el, 'aria-checked', String(on));
      put(x.price, on ? 'In force' : 'Off');
      continue;
    }
    const why = blocked(S, x.id, m);
    flag(x.el, 'blocked', !!why);
    attr(x.el, 'aria-disabled', String(!!why));
    if (x.kind === 'upgrade') {
      const lv = S.up[x.id];
      x.pips.forEach((p, i) => flag(p, 'on', i < lv));
      put(x.price, lv >= UPGRADE_MAX ? 'Complete' : `$${$$(cost(S, x.id, m))}`);
      attr(x.el, 'aria-label', `${UPGRADES[x.id].name}, level ${lv} of ${UPGRADE_MAX}. ${UPGRADES[x.id].desc} ${lv >= UPGRADE_MAX ? 'Complete' : `Costs $${cost(S, x.id, m)}`}`);
    } else {
      const a = ACTIONS[x.id];
      const p = cost(S, x.id, m);
      put(x.price, a.gain ? `+$${a.gain}` : p ? `$${$$(p)}` : x.id === 'repay' ? 'Nil' : 'Free');
      flag(x.price, 'gain', !!a.gain);
    }
  }
}

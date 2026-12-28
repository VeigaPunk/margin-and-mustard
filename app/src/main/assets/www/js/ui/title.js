import { h } from './dom.js';
import { CHARTERS } from '../data/balance.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; return e; };

// Figure 1: a burger drawn as an annual-report chart. The heights are the point.
function burgerChart() {
  const g = s('svg', { viewBox: '0 0 340 236', class: 'fig1', role: 'img', 'aria-label': 'Figure 1. Where your dollar goes: bun 5 cents, land 6 cents, factory 9 cents, counter 5 cents, mustard 1 cent, margin 74 cents.' });
  const x = 18; const w = 178;
  const layer = (d, fill, cls) => g.append(s('path', { d, fill, class: `lay ${cls || ''}` }));
  layer(`M${x} 48C${x} 14 ${x + 40} 6 ${x + w / 2} 6S${x + w} 14 ${x + w} 48z`, '#c98f4e');
  for (const [a, b, r] of [[60, 24, -20], [88, 15, 10], [122, 19, 25], [150, 30, -15], [98, 32, 0], [44, 38, 20], [170, 40, 10]]) g.append(s('ellipse', { cx: a, cy: b, rx: 4, ry: 2, fill: '#f3dca6', transform: `rotate(${r} ${a} ${b})` }));
  layer(`M${x - 5} 52h${w + 10}v5c-8 9-16 0-24 5s-16 1-24-2-16 7-26 3-18-4-26 0-18 2-26-1-18 4-26 0-14 0-18-3-14 0-18-7z`, '#819755');
  layer(`M${x} 67h${w}v16q0 5-5 5H${x + 5}q-5 0-5-5z`, '#6d4630');
  layer(`M${x + 4} 90h${w - 8}v8h-${w - 8}z`, '#eadfc0');
  layer(`M${x} 100h${w}v90h-${w}z`, '#a43e32', 'margin');
  layer(`M${x - 3} 190h${w + 6}v5c-12 3-10 12-16 12s-4-9-14-9-10 4-18 4-6-6-16-6-8 14-15 14-6-13-15-13-14 5-24 5-10-7-18-7-8 6-16 6-20-3-32-11z`, '#e4ae48');
  layer(`M${x} 208h${w}v8q0 14-16 14H${x + 16}q-16 0-16-14z`, '#c98f4e');
  g.append(s('text', { x: x + w / 2, y: 142, class: 'marginword', 'text-anchor': 'middle' }, 'Margin'));
  g.append(s('text', { x: x + w / 2, y: 171, class: 'margincents', 'text-anchor': 'middle' }, '74\u00a2'));
  const lab = (y, y2, name, c) => {
    g.append(s('path', { d: `M${x + w + 6} ${y}H${x + w + 18}L${x + w + 28} ${y2}H${x + w + 34}`, class: 'lead' }));
    g.append(s('text', { x: x + w + 39, y: y2 + 4.5, class: 'lab' }, name));
    g.append(s('text', { x: 336, y: y2 + 4.5, class: 'labc', 'text-anchor': 'end' }, c));
  };
  lab(28, 28, 'Bun', '5\u00a2');
  lab(57, 52, 'The Land', '6\u00a2');
  lab(77, 76, 'The Factory', '9\u00a2');
  lab(94, 100, 'The Counter', '5\u00a2');
  lab(199, 199, 'Mustard', '1\u00a2');
  return g;
}

export function renderTitle(G, node) {
  const saved = G.saved;
  const alive = saved && saved.phase !== 'over';
  const btn = (label, id, run, cls = '', sub) => h('button', { type: 'button', class: `btn ${cls}`, 'data-ui': id, onclick: run }, h('span', { text: label }), sub ? h('small', { text: sub }) : null);
  node.replaceChildren(h('div', { class: 'cover' },
    h('div', { class: 'cover-head' },
      h('p', { class: 'form-no', text: 'Annual report and accounts' }),
      h('h1', null, 'Margin', h('br'), h('i', { text: '&' }), ' Mustard'),
      h('p', { class: 'lede', text: 'From pasture to profit. Keep four departments moving, and your conscience off the balance sheet.' })),
    h('figure', null, h('figcaption', { text: 'Where your dollar goes' }), burgerChart()),
    h('nav', { class: 'cover-nav', 'aria-label': 'Main menu' },
      alive ? btn('Continue company', 'continue', () => G.continueRun(), 'primary', `${CHARTERS[saved.charter].name}, quarter ${saved.q + 1}`) : null,
      btn('Found a company', 'new', () => G.openCharter(), alive ? '' : 'primary'),
      h('div', { class: 'pair' }, btn('How to play', 'how', () => G.openGuide()), btn('Records', 'records', () => G.openRecords())),
      btn('Settings', 'settings', () => G.openSettings(), 'quiet'))));
}

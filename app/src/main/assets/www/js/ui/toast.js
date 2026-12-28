import { h } from './dom.js';
import { icon } from '../render/icons.js';

let box;
let held = false;
const waiting = [];
export function initToasts(node) { box = node; }

// While a sheet is open, notices wait outside the door; only refusals (answers to a tap on that sheet) come in.
export function holdToasts(on) {
  if (held === !!on) return;
  held = !!on;
  if (held) {
    for (const el of [...box.children]) if (!el.classList.contains('deny')) el.remove();
    return;
  }
  waiting.splice(0).forEach(([text, kind, ms], i) => setTimeout(() => toast(text, kind, ms), 350 + i * 450));
}

export function toast(text, kind = '', ms = 3200) {
  if (held && kind !== 'deny') {
    if (waiting.some((w) => w[0] === text)) return;
    waiting.push([text, kind, ms]);
    if (waiting.length > 3) waiting.shift();
    return;
  }
  while (box.children.length >= 3) box.firstChild.remove();
  const mark = { bad: 'megaphone', good: 'check', deny: 'close', award: 'star', news: 'book' }[kind];
  const el = h('div', { class: `toast ${kind}` }, mark ? icon(mark) : null, h('span', { text }));
  box.append(el);
  setTimeout(() => el.classList.add('leaving'), ms);
  setTimeout(() => el.remove(), ms + 260);
}
export function floater(anchor, text, good) {
  if (!anchor) return;
  const n = anchor.querySelectorAll('.floater').length;
  if (n > 2) return;
  const el = h('span', { class: `floater ${good ? 'up' : 'down'}`, 'aria-hidden': 'true', text });
  el.style.marginLeft = `${10 + n * 56}px`;
  anchor.append(el);
  setTimeout(() => el.remove(), 1200);
}

import { h } from './dom.js';
import { icon } from '../render/icons.js';

let box;
export function initToasts(node) { box = node; }
export function toast(text, kind = '', ms = 3200) {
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

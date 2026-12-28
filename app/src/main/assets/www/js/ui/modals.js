// A stack of paper. Each sheet is a dialog; the top one owns focus and the Back button.
import { h } from './dom.js';

const stack = [];
let root;
let onChange = () => {};

export function initModals(node, changed) { root = node; onChange = changed; }
export const modalOpen = () => stack.length > 0;
export const topModal = () => stack[stack.length - 1] || null;

export function openModal({ id, label, title, body = [], actions = [], dismissible = true, tone = '', onClose, onBack }) {
  const back = document.activeElement;
  const headId = `m-${id}-${Date.now()}`;
  const sheet = h('div', { class: `sheet ${tone}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': headId, 'data-modal': id });
  const handle = { id, sheet, dismissible, onBack, close };
  const head = h('header', { class: 'sheet-head' },
    label ? h('p', { class: 'form-no', text: label }) : null,
    h('h2', { id: headId, tabindex: '-1', text: title }));
  const content = h('div', { class: 'sheet-body' }, body);
  const foot = h('footer', { class: 'sheet-foot' });
  sheet.append(head, content, foot);
  handle.content = content;
  handle.setActions = (list) => {
    foot.replaceChildren(...list.filter(Boolean).map((a) => h('button', {
      class: `btn ${a.primary ? 'primary' : ''} ${a.danger ? 'danger' : ''}`, type: 'button', 'data-ui': a.id || '', onclick: () => a.run(handle),
    }, a.label)));
    foot.hidden = list.length === 0;
  };
  handle.setTitle = (t) => { head.querySelector('h2').textContent = t; };
  handle.setActions(actions);
  const wrap = h('div', { class: 'overlay' }, sheet);
  wrap.addEventListener('click', (e) => { if (e.target === wrap && dismissible) close(); });
  wrap.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = [...sheet.querySelectorAll('button,input,[tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent);
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  handle.wrap = wrap;
  root.append(wrap);
  stack.push(handle);
  head.querySelector('h2').focus({ preventScroll: true });
  onChange();

  function close(silent) {
    const i = stack.indexOf(handle);
    if (i < 0) return;
    stack.splice(i, 1);
    wrap.remove();
    if (back && back.isConnected && back.focus) back.focus({ preventScroll: true });
    onChange();
    if (onClose && silent !== true) onClose();
  }
  return handle;
}

export function closeAll() { while (stack.length) stack[stack.length - 1].close(true); }

// Back button: 'handled' when a sheet took it, 'locked' when the top sheet demands a decision, '' when none is open.
export function modalBack() {
  const m = topModal();
  if (!m) return '';
  if (m.onBack) { m.onBack(); return 'handled'; }
  if (m.dismissible) { m.close(); return 'handled'; }
  return 'locked';
}

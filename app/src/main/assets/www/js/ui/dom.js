export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const k in props) {
    const v = props[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.append(k);
  }
}
// Writes only when something changed, which keeps layout quiet at 5 updates a second.
export function put(el, text) {
  const s = String(text);
  if (el.__t !== s) { el.__t = s; el.textContent = s; }
}
export function flag(el, cls, on) {
  const key = `__c_${cls}`;
  if (el[key] !== !!on) { el[key] = !!on; el.classList.toggle(cls, !!on); }
}
export function attr(el, name, value) {
  const key = `__a_${name}`;
  if (el[key] !== value) { el[key] = value; el.setAttribute(name, value); }
}
export const $$ = (n) => Math.floor(n).toLocaleString('en-US');
export const cash = (n) => {
  const v = Math.floor(Math.abs(n) + 1e-9);
  return (n < 0 && v > 0 ? '\u2212$' : '$') + v.toLocaleString('en-US');
};
export const perSec = (n) => `${n < -0.004 ? '\u2212' : '+'}$${Math.abs(n).toFixed(2)}`;
// Accounting style: losses in brackets.
export const acct = (n) => { const v = Math.round(Math.abs(n)).toLocaleString('en-US'); return n < -0.5 ? `(${v})` : v; };
export const signed = (n, d = 1) => `${n < 0 ? '\u2212' : '+'}${Math.abs(n).toFixed(d)}`;

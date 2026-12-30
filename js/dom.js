// The small drawing layer of the interface: trees of h() patched into the page in place, icons, and words for numbers. Text always goes in as text, never as HTML.
import * as D from './data.js';
import { usd } from './sim.js';
import { art, face } from './faces.js';
import { tr } from './lang.js';

/* ---------- drawing the interface ---------- */
const P = d => `<path d="${d}"/>`;
const ICONS = {
  build: P('M4 20h16M7 20V9m0 0 4-5 9 5M7 9h13m-2 0v5m-3 0h6v3h-6z'), fleet: P('M3 15h18l-2.5 5h-13zM6 15V9h7l4 6M9 9V5h2'),
  contracts: P('M6 3h9l4 4v14H6zM9 9h6M9 13h7M9 17h4'), map: P('m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14'),
  money: P('M12 3v18M16.5 7.5C15.500 6 14 5.500 12 5.500c-2.500 0-4.500 1.200-4.500 3.200 0 4.300 9.500 2.200 9.500 6.600 0 2-2 3.200-5 3.200-2.300 0-4-.8-5-2.500'),
  locals: P('M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M2.500 20c0-4 2.500-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 4.500a3.300 3.300 0 0 1 0 6.200M18 14c2.300.8 3.500 2.900 3.500 6'),
  next: P('m9 6 6 6-6 6'), up: P('m6 15 6-6 6 6'), down: P('m6 9 6 6 6-6'), home: P('m3 11 9-7.500 9 7.500M6 9.500V20h12V9.500M10 20v-6h4v6'), above: P('M12 2v9M8.500 7.500 12 11l3.500-3.500M7.500 13 3 15.500l9 5 9-5-4.500-2.500'), full: P('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'),
  menu: P('M4 7h16M4 12h16M4 17h16'), close: P('M6 6l12 12M18 6 6 18'), warn: P('M12 4 2.500 20h19zM12 10v5M12 17.500v.5'), ask: P('M4 4h16v12h-9l-5 4v-4H4zM9 9h6M9 12h4'),
  info: P('M12 11v6M12 7v.5M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18'), good: P('m5 13 4.500 4.500L19 7'), pause: P('M8 5v14M16 5v14'), play: P('M8 5v14l11-7z'), edit: P('m5 19 1-4L16 5l3 3L9 18zM14 7l3 3'),
  calm: P('M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2'), cloudy: P('M7 18a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1.500A3.300 3.300 0 0 1 17 18z'),
  rough: P('M2 9c3 0 3-3 6-3s3 3 6 3 3-3 6-3M2 14c3 0 3-3 6-3s3 3 6 3 3-3 6-3M2 19c3 0 3-3 6-3s3 3 6 3 3-3 6-3'),
  storm: P('M7 14a4 4 0 0 1 0-8 5.500 5.500 0 0 1 10.500 1.200A3.300 3.300 0 0 1 17 14M13 10l-3 5h4l-3 6'), fog: P('M4 7h13M7 11h13M4 15h12M8 19h12'),
  repeat: P('M5 11V9a2 2 0 0 1 2-2h11l-3-3M19 13v2a2 2 0 0 1-2 2H6l3 3'), eye: P('M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6'),
  lock: P('M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3'), fuel: P('M5 20V5h8v15M3.500 20h11M7 8h4v3H7zM13 11h2.500v5.500a1.500 1.500 0 0 0 3 0V9L16 6.500'), repair: P('M14.500 6.500a4 4 0 0 1 5-1.200l-2.700 2.700 1.700 1.700 2.700-2.700a4 4 0 0 1-5.400 4.800L8 19.500 4.500 16l7.700-7.800a4 4 0 0 1 2.300-1.700'), turn: P('M12 7v5l3.500 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18'), night: P('M19.500 14.500A8 8 0 1 1 9.500 4.500a6.500 6.500 0 0 0 10 10'), star: P('m12 3 2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z'),
};
const SVG = Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${v}</svg>`]));

const NONE = {};
export function flat(list, out = []) { for (const k of list) { if (Array.isArray(k)) flat(k, out); else if (k !== null && k !== undefined && k !== false && k !== '') out.push(typeof k === 'object' ? k : String(k)); } return out; }
export const h = (tag, props, ...kids) => ({ tag, props: props || NONE, kids: flat(kids) });
export const portrait = (who, cls = '') => h('i', { class: `face ${cls}`, face: who });
export const icon = (name, cls = '') => h('i', { class: `ic ${cls}`, icon: name });

const SAID = new Set(['title', 'aria-label', 'aria-valuetext', 'placeholder', 'label', 'alt']);
export function setProp(el, k, v) {
  if (SAID.has(k)) v = tr(v);
  if (k === 'key') return;
  if (k === 'class') el.className = v || '';
  else if (k === 'icon') el.innerHTML = SVG[v] || '';                 // constants from this file only
  else if (k === 'face') el.innerHTML = v ? face(v) : '';             // drawn from numbers, see faces.js
  else if (k === 'art') el.innerHTML = v ? art(v) : '';
  else if (k.startsWith('on')) el[k] = v || null;
  else if (k === 'value') { if (el.value !== String(v) && !(el === document.activeElement && (el.tagName === 'TEXTAREA' || el.type === 'text' || el.type === 'number'))) el.value = v; }
  else if (k === 'checked' || k === 'selected' || k === 'readOnly') el[k] = !!v;
  else if (k === 'style') el.style.cssText = v || '';
  else if (v === null || v === undefined || v === false) el.removeAttribute(k);
  else el.setAttribute(k, v === true ? '' : v);
}
export function patchNode(el, v) {
  const old = el.__p || NONE, now = v.props;
  if (old !== now) {
    for (const k in old) if (!(k in now)) setProp(el, k, null);
    for (const k in now) if (now[k] !== old[k] && k !== 'value') setProp(el, k, now[k]);
    el.__p = now;
  }
  if (!('icon' in now) && !('face' in now) && !('art' in now) && !now.own) patchKids(el, v.kids);
  if ('value' in now) setProp(el, 'value', now.value);                // after the children, so a select already has its options
}
export function patchKids(el, kids) {
  const focus = document.activeElement, spare = [], keyed = new Map();
  for (let n = el.firstChild; n; n = n.nextSibling) if (n.__key !== undefined && !keyed.has(n.__key)) keyed.set(n.__key, n); else spare.push(n);
  const use = kids.map(v => {
    if (typeof v === 'string') { const i = spare.findIndex(n => n.nodeType === 3); return i < 0 ? document.createTextNode(tr(v)) : spare.splice(i, 1)[0]; }
    const key = v.props.key === undefined ? undefined : `${v.tag} ${v.props.key}`; let n;
    if (key !== undefined) { n = keyed.get(key); keyed.delete(key); }
    else { const i = spare.findIndex(q => q.localName === v.tag && q.__key === undefined); if (i >= 0) n = spare.splice(i, 1)[0]; }
    if (!n) { n = document.createElement(v.tag); if (key !== undefined) n.__key = key; if (v.tag === 'button') n.type = 'button'; }
    return n;
  });
  for (const n of spare) n.remove();
  for (const n of keyed.values()) n.remove();
  let at = el.firstChild;
  for (let i = 0; i < use.length; i++) {
    const n = use[i], v = kids[i];
    if (n === at) at = at.nextSibling; else el.insertBefore(n, at);
    if (typeof v === 'string') { const t = tr(v); if (n.data !== t) n.data = t; } else patchNode(n, v);
  }
  if (focus && focus !== document.activeElement && focus.isConnected && el.contains(focus)) focus.focus({ preventScroll: true });
}

/* ---------- words and numbers ---------- */
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const pct = v => `${Math.round(v * 100)}%`;
export const plus = n => (n >= 0 ? '+' : '') + usd(n);
export const range = ([a, b]) => Math.round(a / 10) === Math.round(b / 10) ? usd(a) : `${usd(a)} to ${usd(b)}`;
export const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const listed = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] || '';
export const hm = m => { m = Math.max(0, Math.ceil(m)); const d = Math.floor(m / 1440), hh = Math.floor(m % 1440 / 60), mm = m % 60; return d ? `${d} d ${hh} h` : hh ? `${hh} h${mm ? ` ${mm} min` : ''}` : `${mm} min`; };
export const hrs = m => m < 60 ? hm(m) : `${Math.floor(m / 60)} h`;                       // only hours, to compare two times
export const real = s => { if (s < 90) return `${Math.round(s)} s`; const t = Math.round(s / 10) * 10, r = t % 60; return `${Math.floor(t / 60)} min${r ? ` ${r} s` : ''}`; };
export const at = m => { const t = Math.floor(m) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
export const dayOf = m => Math.floor(m / 1440) + 1;
export const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
export const SIZE = { S: 'small', M: 'large', L: 'deep' };
export const TYPE = t => D.BOATS[t]?.label || { sailboat: 'Sailboat', liner: 'Cruise ship' }[t] || t;
export const place = id => { const [d, n] = id.split('.'); return `${D.DOCKS[d].label}, place ${+n + 1}`; };

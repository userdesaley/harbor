// The language of the screens. The rules, the texts in the code and the saves stay English; a text is translated when it is drawn.
// Sentences with changing parts are kept as patterns: "Sell {} for {}?". The parts are translated on their own.
const KEY = 'harbor-lang', LANGS = { en: 'English', he: 'עברית' };
export let lang = 'en';
export const languages = Object.entries(LANGS);
let budget = 0, exact = null, shapes = null, cache = new Map(); const memo = new Map();
export const missing = new Set();                                      // English that is left over, for the tests
const FREE = /^(HARBOR|Ctrl|Esc|Escape|Tab|Enter|px|fps)$/, WORD = /[A-Za-z]{2,}/g, NUM = /^\$?[\d,.]*\d$/;
const UNIT = /\d ?(?:[hdLm]|k)(?![A-Za-z])/g;                            // 16 h, 1 d 4 h, 60 L, $2k
const left = t => (t.match(WORD) || []).reduce((n, w) => n + (FREE.test(w) ? 0 : w.length), 0) + (t.match(UNIT) || []).length;
const swap = t => { const c = t[0], u = c.toUpperCase(); return (c === u ? c.toLowerCase() : u) + t.slice(1); };

function build(table) {
  exact = new Map(); shapes = [];
  for (const [en, he] of Object.entries(table)) {
    if (!/\{#?\}/.test(en)) { exact.set(en, he); continue; }
    const parts = en.split(/\{#?\}/), nums = (en.match(/\{#?\}/g) || []).map(s => s === '{#}'), weight = parts.join('').replace(/\s/g, '').length;
    shapes.push({ parts, nums, he, weight, key: parts.reduce((a, b) => b.length > a.length ? b : a) });
  }
  shapes.sort((a, b) => b.weight - a.weight);
}
// Every way in which a text fits a pattern, at most a few.
function fits(t, S, out = []) {
  const { parts, nums } = S, last = parts.length - 1; if (!t.startsWith(parts[0]) || !t.endsWith(parts[last])) return out;
  const walk = (from, i, got) => {
    if (out.length > 11) return;
    if (i === last) { const end = t.length - parts[last].length; if (end < from) return; const g = t.slice(from, end); if (!nums[i - 1] || NUM.test(g)) out.push([...got, g]); return; }
    for (let at = t.indexOf(parts[i], from), n = 0; at >= 0 && n < 8; at = t.indexOf(parts[i], at + 1), n++) { const g = t.slice(from, at); if (!nums[i - 1] || NUM.test(g)) walk(at + parts[i].length, i + 1, [...got, g]); }
  };
  walk(parts[0].length, 1, []); return out;
}
const fill = (he, got) => { let i = 0; return he.replace(/\{(\d?)\}/g, (_, n) => got[n ? n - 1 : i++]); };
const known = t => exact.get(t) ?? exact.get(swap(t));
function inner(text, depth = 0) {
  if (!left(text)) return text;
  const t = text.trim(), a = text.slice(0, text.indexOf(t)), z = text.slice(a.length + t.length), put = v => a + v + (/(^|\s)[ובלמהכש]$|-$/.test(v) ? '' : z);
  const k = known(t); if (k !== undefined) return put(k);
  const m = memo.get(t); if (m !== undefined) return put(m);
  let best = t, score = left(t); const take = v => { const n = left(v); if (n < score) { best = v; score = n; } return score === 0; };
  memo.set(t, t);                                                       // stops a text that contains itself
  if (depth < 9 && budget-- > 0) search: {
    const colon = t.endsWith(':') && known(t.slice(0, -1)); if (colon && take(colon + ':')) break search;
    const dot = /^(.+)\.$/.exec(t), d = dot && known(dot[1]); if (d !== undefined && d !== null && take(d + '.')) break search;
    const said = /^(?:“([^“”]+)”|"([^"]+)")$/.exec(t); if (said && take(`״${inner(said[1] || said[2], depth + 1)}״`)) break search;
    const who = /^([^:]{2,60}): (.+)$/s.exec(t), w = who && known(who[1]); if (w && take(`${w}: ${inner(who[2], depth + 1)}`)) break search;
    for (const s of [t, swap(t)]) for (const S of shapes) if (s.includes(S.key)) for (const got of fits(s, S)) if (take(fill(S.he, got.map(g => inner(g, depth + 1))))) break search;
    const art = /^(an?|the) (.+)$/i.exec(t); if (art && take(inner(art[2], depth + 1))) break search;
    if (t.endsWith('.') && t.indexOf('. ') < 0 && take(inner(t.slice(0, -1), depth + 1) + '.')) break search;
    // Parts one after the other: cut where a sentence, a list or a known piece ends.
    for (const re of [/\n/g, /[.!?”"] /g, /; /g, /: /g, /, /g, / and /g, / \(/g, / /g]) {
      const list = [...t.matchAll(re)].slice(0, 9);
      for (const c of list) {
        const d = c[0], i = c.index, L = t.slice(0, i), R = t.slice(i + d.length); if (!L || !R) continue;
        if (d === ' and ') { const l = inner(L, depth + 1); if (left(l) < left(L) && take(`${l} ו${inner(R, depth + 1)}`)) break search; continue; }
        const stop = /^[.!?”"]/.test(d), A = stop ? L + d[0] : L, l = inner(A, depth + 1); if (left(A) && left(l) >= left(A)) continue;
        if (!stop && d !== ' ' && take(l + inner(t.slice(i), depth + 1))) break search;      // ", worth $300" can be a text of its own
        if (take(l + (stop ? d.slice(1) : d) + inner(R, depth + 1))) break search;
      }
    }
  }
  if (score && budget <= 0) memo.delete(t); else memo.set(t, best); return put(best);
}
// Prefix letters join a word and take a hyphen before a number; numbers with a sign keep their order from left to right.
const tidy = t => t.replace(/(\d) m(?![A-Za-z])/g, '$1 מ׳').replace(/(\$[\d,.]*\d)k(?![A-Za-z])/g, '$1 אלף').replace(/(^|[\s(״])([ובלמהכש]{1,2})-(?=[\u05d0-\u05ea])/g, '$1$2').replace(/(^|[\s(״])([ובלמהכש]{1,2})(?=[$\d+])/g, '$1$2-').replace(/(?:[+\u2212]|(?<![\u05d0-\u05ea])-)?\$[\d,.]*\d[kM]?|(?<![\d\u05d0-\u05ea])[+\u2212-]\d(?:[\d,.]*\d)?%?/g, '\u2066$&\u2069');
export function tr(v) {
  if (lang === 'en' || typeof v !== 'string' || !v) return v;
  let r = cache.get(v); if (r !== undefined) return r;
  if (cache.size > 6000) cache = new Map(); if (memo.size > 6000) memo.clear();
  budget = 1500; r = inner(v); if (left(r) && missing.size < 2000) missing.add(v); r = tidy(r); cache.set(v, r); return r;
}
export async function setLang(l, store = true) {
  const next = LANGS[l] ? l : 'en'; if (next === 'he' && !exact) build((await import('./he.js')).HE);
  lang = next; if (store) try { localStorage.setItem(KEY, lang); } catch { /* the choice lasts until the page is closed */ }
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr'; document.title = tr('Harbor');
  for (const el of document.querySelectorAll('body > [aria-label]')) { el.__label ??= el.getAttribute('aria-label'); el.setAttribute('aria-label', tr(el.__label)); }
  for (const el of document.querySelectorAll('#unphoto, #turn p, #loading h1, #loading-text')) { el.__text ??= el.textContent; el.textContent = tr(el.__text); }
}
let first = 'en'; try { first = localStorage.getItem(KEY) || 'en'; } catch { /* no storage: English */ }
if (first !== 'en') await setLang(first, false).catch(() => {});        // without the word list the game goes on in English

// Portraits, drawn as SVG from a few numbers. Only constants and numbers reach the markup, never a name.
import { CAST, FINDS } from './people.js';

const SKIN = [['#f3d2b8', '#dfae8c'], ['#eec39c', '#d29c72'], ['#d9a273', '#b97e50'], ['#b97a4b', '#935a32'], ['#7d4e30', '#5d3721']];
const HAIR = ['#2a2320', '#5b3a24', '#96582c', '#c9964a', '#e0c48a', '#cfd2d2'];
const WEAR = ['#2f4a63', '#c8503c', '#4d8a62', '#d9a63a', '#8b5a86', '#3f7fa6', '#6d7a50', '#b5653f'], BACK = ['#b9d3d6', '#f0d9b5', '#cfe0d0', '#ecd6cf', '#c4d4e6', '#e3dcc0'];
const e = (cx, cy, rx, ry, f, more = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${more}/>`;
const p = (d, f, more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
const line = (d, c, w = 2) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

function draw(L) {
  const [skin, shade] = SKIN[L.skin], hair = HAIR[L.tint], dark = '#33261f', w = L.wide ? 17.5 : L.young ? 15.5 : 15.5, cy = L.young ? 33 : 31, h = L.young ? 16.5 : 19, out = [];
  out.push(`<rect width="64" height="64" fill="${L.back}"/>`);
  // hair behind the head
  if (L.hair === 'sleek') out.push(p(`M14 48 Q10 12 32 10 Q54 12 50 48 L43 48 L43 26 L21 26 L21 48Z`, hair));
  if (L.hair === 'bob') out.push(p(`M14 41 Q11 11 32 11 Q53 11 50 41 Q46 44 42 41 L22 41 Q18 44 14 41Z`, hair));
  if (L.hair === 'long') out.push(p(`M13 54 Q11 11 32 11 Q53 11 51 54Z`, hair));
  if (L.hair === 'curls') out.push([[18, 24, 9], [16, 34, 8], [18, 43, 7], [46, 24, 9], [48, 34, 8], [46, 43, 7], [32, 16, 12]].map(q => e(q[0], q[1], q[2], q[2], hair)).join(''));
  if (L.hair === 'bunches') out.push(e(12, 32, 6, 9, hair) + e(52, 32, 6, 9, hair) + e(16.500, 26, 2.500, 2.500, '#c8503c') + e(47.500, 26, 2.500, 2.500, '#c8503c'));
  if (L.hair === 'bun') out.push(e(32, 9, 8, 6.500, hair));
  // shoulders and neck
  out.push(p(`M6 66 Q8 52 24 50 L40 50 Q56 52 58 66Z`, L.wear), p(`M26 44 L26 51 Q32 57 38 51 L38 44Z`, shade));
  if (L.sharp) out.push(p('M24 50 L32 62 L40 50 L43 51 L35 66 L29 66 L21 51Z', '#f4eddc')); else out.push(line('M24 51 Q32 59 40 51', '#ffffff90', 2));
  // head
  out.push(e(32 - w, cy + 1, 3.200, 4.500, shade), e(32 + w, cy + 1, 3.200, 4.500, shade), e(32, cy, w, h, skin));
  if (L.beard === 'full') out.push(p(`M${32 - w} ${cy + 1} Q${31 - w} ${cy + 22} 32 ${cy + 24} Q${33 + w} ${cy + 22} ${32 + w} ${cy + 1} Q${28 + w} ${cy + 9} 32 ${cy + 7} Q${36 - w} ${cy + 9} ${32 - w} ${cy + 1}Z`, hair));
  if (L.beard === 'short') out.push(p(`M${32 - w} ${cy + 4} Q${33 - w} ${cy + 19} 32 ${cy + 19.500} Q${31 + w} ${cy + 19} ${32 + w} ${cy + 4} Q${28 + w} ${cy + 9} 32 ${cy + 8} Q${36 - w} ${cy + 9} ${32 - w} ${cy + 4}Z`, hair, 'opacity=".85"'));
  // hair in front
  const top = cy - h;
  if (L.hair === 'short' || L.hair === 'curls') out.push(p(`M${31 - w} ${cy - 3} Q${30 - w} ${top - 3} 32 ${top - 3} Q${34 + w} ${top - 3} ${33 + w} ${cy - 3} Q${30 + w} ${cy - 9} 38 ${top + 7} Q26 ${top + 9} ${34 - w} ${cy - 9}Z`, hair));
  if (L.hair === 'sleek' || L.hair === 'long') out.push(p(`M${31 - w} ${cy + 1} Q${30 - w} ${top - 3} 32 ${top - 3} Q${34 + w} ${top - 3} ${33 + w} ${cy + 1} Q${30 + w} ${cy - 9} 26 ${top + 4} Q${36 - w} ${cy - 9} ${31 - w} ${cy + 1}Z`, hair));
  if (['bob', 'bunches', 'bun'].includes(L.hair)) out.push(p(`M${31 - w} ${cy - 1} Q${30 - w} ${top - 3} 32 ${top - 3} Q${34 + w} ${top - 3} ${33 + w} ${cy - 1} Q${31 + w} ${cy - 9} ${28 + w} ${top + 9} Q32 ${top + 6} ${36 - w} ${top + 9} Q${33 - w} ${cy - 9} ${31 - w} ${cy - 1}Z`, hair));
  // eyes, brows, nose, mouth
  const ey = cy + 1, r = L.young ? 2.6 : 2.1;
  for (const s of [-1, 1]) {
    const x = 32 + s * 6.6; out.push(e(x, ey, r + 1.500, r + .9, '#fffdf6'), e(x + .3, ey + .2, r * .82, r, dark), e(x + 1, ey - .7, .7, .7, '#ffffff'));
    out.push(line(L.sharp ? `M${x - s * 3.4} ${ey - 4.6} Q${x} ${ey - 7.200} ${x + s * 4} ${ey - 6.200}` : `M${x - 3.4} ${ey - 5} Q${x} ${ey - 6.800} ${x + 3.4} ${ey - 5}`, L.tint === 5 ? '#a9adad' : L.tint === 4 ? '#b08d4e' : dark, L.sharp ? 1.6 : 2));
  }
  if (L.glasses) out.push([-1, 1].map(s => `<circle cx="${32 + s * 6.6}" cy="${ey}" r="5.6" fill="#ffffff30" stroke="${L.old ? '#a07a2c' : '#2b3b45'}" stroke-width="1.5"/>`).join('') + line(`M31 ${ey - .8} Q32 ${ey - 1.600} 33 ${ey - .8}`, L.old ? '#a07a2c' : '#2b3b45', 1.5));
  out.push(line(`M32.500 ${ey + 2} Q35 ${ey + 6} 31.500 ${ey + 6.500}`, shade, 1.8));
  if (L.old) out.push(line(`M19.500 ${ey + 6} Q22 ${ey + 8} 23 ${ey + 7}`, shade, 1.2) + line(`M44.500 ${ey + 6} Q42 ${ey + 8} 41 ${ey + 7}`, shade, 1.2));
  if (L.freckles) out.push([[22, 5], [24.500, 6.500], [40, 6.500], [42.500, 5]].map(q => e(q[0], ey + q[1], .8, .8, shade)).join(''));
  const my = ey + (L.young ? 9.500 : 11);
  out.push(L.lips ? p(`M27 ${my - .4} Q30 ${my - 2} 32 ${my - 1} Q34 ${my - 2} 37.500 ${my - 1.200} Q33 ${my + 3} 27 ${my - .4}Z`, '#a8323a') : p(`M26.500 ${my - 1} Q32 ${my + 4} 37.500 ${my - 1} Q32 ${my + 1.200} 26.500 ${my - 1}Z`, '#8d3a34') );
  if (L.beard === 'moustache') out.push(p(`M32 ${my - 3.500} Q24 ${my - 5} 20 ${my + 1.500} Q27 ${my + 2} 32 ${my - .8} Q37 ${my + 2} 44 ${my + 1.500} Q40 ${my - 5} 32 ${my - 3.500}Z`, hair));
  if (L.scar) out.push(line(`M42 ${ey + 4} L45 ${ey + 9}`, '#d9a08a', 1.500));
  // hats
  if (L.hat === 'beanie') out.push(p(`M${30 - w} ${cy - 7} Q${31 - w} ${top - 7} 32 ${top - 7} Q${33 + w} ${top - 7} ${34 + w} ${cy - 7}Z`, '#a93226'), `<rect x="${29 - w}" y="${cy - 11}" width="${w * 2 + 6}" height="6" rx="3" fill="#c2473a"/>`);
  if (L.hat === 'cap') out.push(p(`M${31 - w} ${cy - 8} Q${30 - w} ${top - 6} 32 ${top - 6} Q${34 + w} ${top - 6} ${33 + w} ${cy - 8}Z`, '#f6f2e6'), p(`M${29 - w} ${cy - 7} Q32 ${cy - 13} ${35 + w} ${cy - 7} Q32 ${cy - 4} ${29 - w} ${cy - 7}Z`, '#1d2c38'), e(32, top + 3, 2.2, 2.2, '#d9a63a'));
  if (L.hat === 'chef') out.push([[23, top - 3, 7], [41, top - 3, 7], [32, top - 6, 8.500]].map(q => e(q[0], q[1], q[2], q[2], '#ffffff')).join(''), `<rect x="${33 - w}" y="${top}" width="${w * 2 - 2}" height="8" rx="2" fill="#f1ece0"/>`);
  if (L.hat === 'sun') out.push(e(32, top + 6, w + 11, 4.500, '#e8cf8f'), p(`M${36 - w} ${top + 5} Q${36 - w} ${top - 8} 32 ${top - 8} Q${28 + w} ${top - 8} ${28 + w} ${top + 5}Z`, '#f0dca4'), `<rect x="${35.500 - w}" y="${top + 1}" width="${w * 2 - 7}" height="3" fill="#8b5a86"/>`);
  if (L.bandana) out.push(p(`M${31 - w} ${cy - 7} Q${31 - w} ${top - 4} 32 ${top - 4} Q${33 + w} ${top - 4} ${33 + w} ${cy - 7} Q32 ${cy - 13} ${31 - w} ${cy - 7}Z`, '#2b7a78'), [[24, 5], [32, 2], [40, 5]].map(q => e(q[0], top + q[1], 1.200, 1.200, '#f4eddc')).join(''));
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${out.join('')}</svg>`;
}

// Skippers whose name suggests how they wear their hair; the rest follows from the name as a number.
const SHORT = new Set(['Tom', 'Jonas', 'Sam', 'Rufus', 'Otto', 'Hugo', 'Walt', 'Amos', 'Finn', 'Luca', 'Isak', 'Silas', 'Ravi', 'Kai', 'Gil']);
const TONE = { Okoro: 4, Rao: 3, Haddad: 2, Menon: 3, Nakoa: 2, Moretti: 1 };
function skipperLook(name) {
  let n = 7; for (let i = 0; i < name.length; i++) n = (Math.imul(n, 31) + name.charCodeAt(i)) >>> 0;
  const pick = (list, k) => list[Math.floor(n / k) % list.length], parts = name.split(' '), short = SHORT.has(parts[0]), skin = Object.hasOwn(TONE, parts[1]) ? TONE[parts[1]] : pick([0, 1, 1, 2], 3);
  return { skin, tint: skin >= 2 ? pick([0, 0, 1], 5) : pick([0, 1, 2, 3, 4, 5], 5), hair: short ? pick(['short', 'short', 'curls', 'bald'], 7) : pick(['bob', 'long', 'curls', 'bun', 'sleek'], 7),
    beard: short ? pick(['full', 'short', 'moustache', '', ''], 11) : '', hat: pick(['cap', '', 'beanie', '', 'cap'], 13), glasses: pick([0, 0, 0, 1], 17), wear: pick(WEAR, 19), back: pick(BACK, 23), wide: pick([0, 1, 0], 29), freckles: pick([0, 0, 1], 37) };
}

const HIDDEN = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="#cbbf9f"/><circle cx="32" cy="27" r="13" fill="#a99a75"/><path d="M8 66q2-22 24-22t24 22z" fill="#a99a75"/></svg>';
const cache = new Map();
// who: a name from the cast, 'k:' and a skipper's name, or '?' for somebody not met yet.
export function face(who) {
  let v = cache.get(who); if (v) return v;
  v = who.startsWith('k:') ? draw(skipperLook(who.slice(2))) : Object.hasOwn(CAST, who) ? draw(CAST[who].look) : HIDDEN;
  if (cache.size > 200) cache.clear(); cache.set(who, v); return v;
}

/* ---------- pictures for the collection, 48 x 48 ---------- */
const ART = {
  buoy: '<circle cx="24" cy="26" r="14" fill="#5fae8e"/><path d="M12 20q12 12 25 0M24 12v28M12 32q12-9 25 0" stroke="#8a6a3a" stroke-width="2" fill="none"/><ellipse cx="19" cy="20" rx="4" ry="2.500" fill="#fff" opacity=".7"/>',
  boot: '<path d="M16 8h13v20l10 5q3 2 2 7H16z" fill="#6b4a2e"/><path d="M15 38h27v4H15z" fill="#33261f"/><path d="M29 14h-6M29 19h-6M29 24h-6" stroke="#e8cf8f" stroke-width="2"/>',
  spoon: '<g transform="rotate(35 24 24)"><ellipse cx="24" cy="13" rx="7" ry="9" fill="#c3ccd1"/><path d="M22.500 21h3l1 20q-2.500 3-5 0z" fill="#a9b4ba"/><ellipse cx="22" cy="11" rx="2.500" ry="4" fill="#fff" opacity=".7"/></g>',
  pearl: '<path d="M8 30q16 14 32 0-2 12-16 12T8 30z" fill="#7f8f93"/><path d="M8 28q3-17 16-17t16 17q-16 9-32 0z" fill="#a9b7ba"/><path d="M19 28q-1-8 6-8t6 6-5 6-7-4z" fill="#fff6ec"/>',
  sextant: '<path d="M24 8 8 38q16 6 32 0z" fill="none" stroke="#b5842c" stroke-width="3"/><path d="M24 8l5 30" stroke="#8a6320" stroke-width="3"/><circle cx="24" cy="10" r="4" fill="#d9a63a"/><circle cx="29" cy="37" r="3" fill="#d9a63a"/>',
  duck: '<path d="M8 28q10 4 14-3-6-12 5-15 11-1 10 9 0 5-3 7 8 13-9 14Q8 40 8 28z" fill="#ffd24a"/><path d="M37 17l7 2-7 3z" fill="#d9772c"/><circle cx="31" cy="16" r="1.800" fill="#33261f"/>',
  tooth: '<path d="M10 12h28L25 42z" fill="#f4f0e4"/><path d="M10 12h28l-2 6H12z" fill="#b7a98c"/><path d="M25 42 38 12" stroke="#cfc7b2" stroke-width="2"/>',
  phone: '<rect x="14" y="7" width="20" height="34" rx="4" fill="#26323a"/><rect x="16.500" y="11" width="15" height="24" fill="#7fc4d6"/><path d="M8 14q-3 9 0 18M40 14q3 9 0 18" stroke="#c8503c" stroke-width="2.500" fill="none"/>',
  figure: '<circle cx="25" cy="13" r="6" fill="#d9a273"/><path d="M17 14q0-9 9-9 7 1 6 6-6-3-9 1 0 6-4 9z" fill="#8a4b2a"/><path d="M20 19h9l5 14-9 10-10-7z" fill="#3f7fa6"/><path d="M13 34l12 9" stroke="#d9a63a" stroke-width="3"/>',
  whale: '<path d="M4 28q6-13 21-12 12 1 14 9l5-6q2 9-6 13-14 9-28 2-5-2-6-6z" fill="#3d5a6e"/><path d="M6 32q14 6 28 1-14 8-24 3z" fill="#dfe8ea"/><circle cx="13" cy="26" r="1.500" fill="#fff"/><path d="M18 14q0-6-5-6M18 14q0-6 5-6" stroke="#7fc4d6" stroke-width="2.500" fill="none"/>',
  dolphins: '<path d="M6 34Q8 14 27 13l4-6 2 8q8 5 9 13-9-7-16-5Q14 25 6 34z" fill="#6f93a8"/><path d="M4 39q6-4 11 0t11 0 11 0 8 0" stroke="#3f7fa6" stroke-width="3" fill="none"/>',
  balloon: '<path d="M10 20q0-15 14-15t14 15q0 8-11 17h-6Q10 28 10 20z" fill="#c8503c"/><path d="M19 6q-6 14 2 31h6q8-17 2-31-5-2-10 0z" fill="#f4eddc"/><path d="M20 39h8v5h-8z" fill="#8a6a3a"/>',
  stars: '<rect width="48" height="48" rx="4" fill="#1b2c47"/><path d="M8 12 28 26" stroke="#ffe9a8" stroke-width="2.500"/><path d="M24 6l14 9" stroke="#ffe9a8" stroke-width="1.500"/><circle cx="29" cy="27" r="3" fill="#fff"/><circle cx="38" cy="15" r="2" fill="#fff"/><path d="M10 34h1M20 40h1M38 36h1M15 26h1" stroke="#fff" stroke-width="2"/>',
  ghost: '<rect width="48" height="48" rx="4" fill="#2c4252"/><path d="M12 32h26l-4 7H15z" fill="#a9d0c8"/><path d="M24 7v25M15 12q-3 9 0 17h8V12zM26 12q8 8 9 17h-9z" stroke="#a9d0c8" fill="#a9d0c890"/><path d="M4 42q8-4 14 0t14 0 12 0" stroke="#7f9fa8" stroke-width="2" fill="none"/>',
  fireworks: '<rect width="48" height="48" rx="4" fill="#1b2338"/><path d="M19 20V8M19 20v12M19 20H7M19 20h12M19 20l-8-8M19 20l8 8M19 20l8-8M19 20l-8 8" stroke="#ffd24a" stroke-width="2.200" stroke-dasharray="4 2"/><path d="M35 34v-8M35 34v8M35 34h-8M35 34h8M35 34l-5-5M35 34l5 5M35 34l5-5M35 34l-5 5" stroke="#ee6f5b" stroke-width="2" stroke-dasharray="3 2"/>',
  logbook: '<rect x="9" y="7" width="29" height="34" rx="2" fill="#2f4a63"/><rect x="9" y="7" width="6" height="34" fill="#1d2f40"/><path d="M20 15h13M20 20h9" stroke="#e8cf8f" stroke-width="2"/><path d="M20 32q6-7 12-2l3-3v7l-3-2q-6 4-12 0z" fill="#e8cf8f"/>',
  drawing: '<rect x="5" y="8" width="38" height="32" fill="#fffdf4" stroke="#c9bb98"/><path d="M5 31h38v9H5z" fill="#6fb6d6"/><path d="M13 26h20l-4 8H17z" fill="#c8503c"/><path d="M23 26V13l9 10h-9" fill="#ffd24a"/><circle cx="37" cy="14" r="4" fill="#ffb52e"/><path d="M19 29h.1M26 29h.1M20 31q3 2 6 0" stroke="#33261f" stroke-width="1.800" stroke-linecap="round" fill="none"/>',
  song: '<rect x="6" y="12" width="36" height="25" rx="3" fill="#33414a"/><circle cx="17" cy="23" r="5" fill="#f4eddc"/><circle cx="31" cy="23" r="5" fill="#f4eddc"/><circle cx="17" cy="23" r="1.800" fill="#33414a"/><circle cx="31" cy="23" r="1.800" fill="#33414a"/><path d="M15 32h18" stroke="#7fc4d6" stroke-width="3"/>',
  postcard: '<rect x="5" y="11" width="38" height="27" fill="#fffaf0" stroke="#c9bb98"/><path d="M25 14v21" stroke="#c9bb98"/><rect x="33" y="14" width="7" height="8" fill="#c8503c"/><path d="M9 18h12M9 23h12M9 28h8M28 27h11M28 31h11" stroke="#7c8a94" stroke-width="1.500"/><circle cx="32" cy="18" r="4" fill="none" stroke="#33414a"/>',
  ladle: '<path d="M30 6q8 0 6 7L25 32" stroke="#d9a63a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M8 28h22q0 13-11 13T8 28z" fill="#e8b93c"/><path d="M11 30h9" stroke="#fff3c4" stroke-width="2"/>',
  compass: '<circle cx="24" cy="26" r="16" fill="#b5842c"/><circle cx="24" cy="26" r="12.500" fill="#fffaf0"/><path d="M24 16l4 10h-8z" fill="#c8503c"/><path d="M24 36l4-10h-8z" fill="#33414a"/><circle cx="24" cy="7" r="3.500" fill="none" stroke="#b5842c" stroke-width="2.500"/>',
  bell: '<path d="M10 35q5-4 5-14 0-11 9-11t9 11q0 10 5 14z" fill="#c9962e"/><circle cx="24" cy="38" r="3.500" fill="#8a6320"/><path d="M20 9q4-5 8 0" stroke="#8a6320" stroke-width="3" fill="none"/><path d="M19 17q-1 6-2 11" stroke="#f3d98a" stroke-width="2" fill="none"/>',
  cat: '<path d="M12 42q-2-15 8-19h8q10 4 8 19z" fill="#8d979c"/><circle cx="24" cy="18" r="10" fill="#a3adb2"/><path d="M14.500 15 14 5l8 5zM33.500 15 34 5l-8 5z" fill="#8d979c"/><path d="M19 17h.1M29 17h.1" stroke="#2b7a48" stroke-width="4" stroke-linecap="round"/><path d="M22 22l2 2 2-2" stroke="#33261f" stroke-width="1.500" fill="none"/><path d="M36 38q8-2 5-11" stroke="#8d979c" stroke-width="4" fill="none" stroke-linecap="round"/>',
};
const UNKNOWN = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 18q0-7 7-7t7 6q0 5-7 8v5M25 36v1" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
export const art = key => Object.hasOwn(ART, key) ? `<svg viewBox="0 0 48 48" aria-hidden="true">${ART[key]}</svg>` : UNKNOWN;
export const missingArt = () => Object.keys(FINDS).filter(k => !Object.hasOwn(ART, k));

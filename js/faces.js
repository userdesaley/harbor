// Portraits: small pictures in faces/, and the pictures of the collection, drawn as SVG. Only names from the lists here reach the markup.
import { FINDS } from './people.js';

const PEOPLE = new Set(['tomas', 'mia', 'ingrid', 'vales', 'bruno', 'vivian', 'rosa', 'marta', 'bank', 'radio']);
// The skippers of content.js, SKIPPER_NAMES. Each has a face of their own.
const SKIPPERS = new Set(['Ada Finch', 'Tom Harrow', 'Mira Vane', 'Jonas Pike', 'Edda Holm', 'Sam Okoro', 'Lena Marsh', 'Rufus Bell', 'Ines Calder', 'Otto Brandt', 'Nell Quayle', 'Hugo Sands', 'Priya Rao', 'Walt Gannet', 'Greta Lund',
  'Amos Teal', 'Yara Haddad', 'Finn Corrie', 'Dora Kemp', 'Luca Moretti', 'Wren Abbott', 'Isak Dahl', 'Maeve Doyle', 'Silas Rook', 'Tilda Frost', 'Ravi Menon', 'Bess Tolliver', 'Kai Nakoa', 'Olive Strand', 'Gil Fairway']);
const file = who => who.startsWith('k:') ? SKIPPERS.has(who.slice(2)) ? who.slice(2).toLowerCase().replace(' ', '-') : 'hidden' : PEOPLE.has(who) ? who : 'hidden';
// who: a name from the cast, 'k:' and a skipper's name, or '?' for somebody not met yet.
export const face = who => `<img src="faces/${file(who)}.webp" alt="" decoding="async" draggable="false">`;
// Fetched while nobody waits for them, so that a friend does not appear without a face.
export const fetchFaces = () => { for (const who of PEOPLE) new Image().src = `faces/${who}.webp`; };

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
  lantern: '<path d="M17 12q7-9 14 0" stroke="#33414a" stroke-width="2.500" fill="none"/><path d="M16 12h16l-2 5H18z" fill="#8a6320"/><rect x="16" y="17" width="16" height="19" rx="2" fill="#ffe9a8"/><path d="M24 21q5 6 0 12-5-6 0-12z" fill="#f0902c"/><path d="M24 26q2 3 0 6-2-3 0-6z" fill="#fff6d0"/><path d="M20 17v19M28 17v19" stroke="#8a6320" stroke-width="1.500"/><path d="M14 36h20v5H14z" fill="#b5842c"/><path d="M14 36h20" stroke="#f3d98a" stroke-width="1.500"/>',
  cat: '<path d="M12 42q-2-15 8-19h8q10 4 8 19z" fill="#8d979c"/><circle cx="24" cy="18" r="10" fill="#a3adb2"/><path d="M14.500 15 14 5l8 5zM33.500 15 34 5l-8 5z" fill="#8d979c"/><path d="M19 17h.1M29 17h.1" stroke="#2b7a48" stroke-width="4" stroke-linecap="round"/><path d="M22 22l2 2 2-2" stroke="#33261f" stroke-width="1.500" fill="none"/><path d="M36 38q8-2 5-11" stroke="#8d979c" stroke-width="4" fill="none" stroke-linecap="round"/>',
};
const UNKNOWN = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M18 18q0-7 7-7t7 6q0 5-7 8v5M25 36v1" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
export const art = key => Object.hasOwn(ART, key) ? `<svg viewBox="0 0 48 48" aria-hidden="true">${ART[key]}</svg>` : UNKNOWN;
export const missingArt = () => Object.keys(FINDS).filter(k => !Object.hasOwn(ART, k));

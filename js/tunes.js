// The tunes of the harbor, written down, and how they are arranged. Pure: no sound here, so that tools/tunes.mjs can check them. music.js plays what score() gives.
// Everything stays in the notes of G major, so one tune can follow any other and the small sounds of the game (coin, message, bell) always fit.
// A bar is a row of notes "name.length", the length in eighths, "-" is a rest. c: a chord for each bar, two with a "+". beat: seconds for an eighth.
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 10], m7: [0, 3, 10], '^': [4, 7, 11], s: [0, 5, 7] };
export const midi = s => { const m = /^([A-G])(#?)(\d)$/.exec(s); return STEP[m[1]] + (m[2] ? 1 : 0) + 12 * (+m[3] + 1); };
export const chord = s => { const [, r, x, k, b, y] = /^([A-G])(#?)(m7|m|7|\^|s|)(?:\/([A-G])(#?))?$/.exec(s), root = STEP[r] + (x ? 1 : 0); return { pcs: KIND[k].map(i => (root + i) % 12), bass: b ? STEP[b] + (y ? 1 : 0) : root }; };

/* style: how the guitar plays (waltz, roll, sway, walk, still). lead: who may carry the tune, one is drawn for each part. form: the order of the parts. pad: how loud the soft chords lie under it. */
export const TUNES = {
  // The tune of the harbor itself: a wave that goes up at once and runs out slowly. It comes back in the evening, at dawn and at night.
  quay: { bar: 6, beat: 0.335, style: 'waltz', lead: ['guitar', 'box', 'flute'], pad: 0.6, form: 'IABCB', parts: {
    I: { m: '-.6|-.6', c: 'G G' },
    A: { m: 'G4.2 E5.3 D5.1|B4.4 D5.2|C5.2 E5.3 D5.1|B4.6|A4.2 C5.3 B4.1|G4.4 E4.2|F#4.2 A4.2 C5.2|B4.2 A4.4', c: 'G G/B C G Am C D7 D' },
    B: { m: 'G4.2 E5.3 D5.1|B4.4 D5.2|C5.2 G5.3 E5.1|D5.6|E5.2 D5.2 B4.2|C5.2 B4.2 G4.2|A4.3 F#4.1 A4.2|G4.6', c: 'G G/B C G Em C D G' },
    C: { m: 'B4.2 E5.2 G5.2|F#5.3 E5.1 D5.2|E5.2 G5.2 E5.2|D5.6|C5.2 E5.2 A5.2|G5.3 F#5.1 E5.2|E5.2 D5.2 C5.2|D5.2 C5.2 A4.2', c: 'Em Bm C G Am Em C D7' } } },
  nets: { bar: 6, beat: 0.35, style: 'sway', lead: ['guitar', 'box'], pad: 0.5, form: 'IABAB', parts: {
    I: { m: '-.6|-.6', c: 'G G' },
    A: { m: 'G4.2 B4.1 D5.2 B4.1|E5.3 C5.3|D5.2 B4.1 G4.2 B4.1|A4.5 -.1|B4.2 E5.1 G5.2 E5.1|C5.2 E5.1 D5.2 C5.1|B4.2 D5.1 A4.2 F#4.1|G4.5 -.1', c: 'G C G D Em C G/D+D G' },
    B: { m: 'E5.3 G5.3|D5.2 B4.1 D5.3|C5.2 E5.1 A4.3|F#4.2 A4.1 D5.3|E5.2 F#5.1 G5.3|D5.2 E5.1 B4.3|C5.2 B4.1 A4.2 F#4.1|G4.5 -.1', c: 'C G Am D C G Am+D G' } } },
  west: { bar: 8, beat: 0.35, style: 'walk', lead: ['flute', 'guitar'], pad: 0.6, form: 'IABA', parts: {
    I: { m: '-.8', c: 'G' },
    A: { m: 'D5.3 B4.1 G4.2 A4.2|B4.6 -.2|C5.3 D5.1 E5.2 C5.2|A4.6 -.2|D5.3 E5.1 G5.2 D5.2|E5.3 D5.1 B4.4|C5.2 E5.2 D5.2 A4.2|G4.6 -.2', c: 'G Em C D G Em C+D G' },
    B: { m: 'G5.3 F#5.1 E5.4|D5.3 B4.1 D5.4|E5.3 D5.1 C5.2 E5.2|D5.6 -.2|C5.2 B4.2 A4.2 C5.2|B4.3 G4.1 E4.4|G4.2 C5.2 B4.1 A4.3|G4.6 -.2', c: 'Em Bm C G Am Em C+D G' } } },
  ferry: { bar: 6, beat: 0.315, style: 'roll', lead: ['box', 'flute', 'guitar'], pad: 0.6, form: 'IABAB', parts: {
    I: { m: '-.6|-.6', c: 'Am Am' },
    A: { m: 'A4.4 B4.2|B4.3 A4.1 G4.2|A4.4 C5.2|B4.6|C5.4 D5.2|D5.3 C5.1 B4.2|G4.2 B4.2 G4.2|A4.6', c: 'Am G Am Em C G Em Am' },
    B: { m: 'E5.4 D5.2|D5.3 C5.1 B4.2|C5.4 E5.2|D5.6|E5.2 D5.2 C5.2|B4.3 C5.1 D5.2|B4.2 G4.2 E4.2|A4.6', c: 'Am G C D C G Em Am' } } },
  lights: { bar: 6, beat: 0.42, style: 'roll', lead: ['guitar', 'box', 'flute'], pad: 0.8, form: 'IAB', parts: {
    I: { m: '-.6|-.6', c: 'Em Em' },
    A: { m: 'B4.4 E5.2|B4.4 A4.2|G4.4 A4.2|B4.6|C5.4 E5.2|D5.2 B4.2 G4.2|A4.4 F#4.2|E4.6', c: 'Em Em/D C^ G/B Am7 Em/G D Em' },
    B: { m: 'E5.4 D5.2|F#5.4 E5.2|D5.3 E5.1 G5.2|B4.6|C5.2 E5.2 G5.2|F#5.2 D5.2 A4.2|B4.3 A4.1 G4.2|E4.6', c: 'C D G Em C D Em Em' } } },
  gulls: { bar: 6, beat: 0.33, style: 'sway', lead: ['flute', 'guitar'], pad: 0.5, form: 'IABAB', parts: {
    I: { m: '-.6|-.6', c: 'G C/G' },
    A: { m: 'D5.2 G5.1 B4.2 D5.1|E5.3 -.3|D5.2 B4.1 G4.2 A4.1|A4.3 -.3|C5.2 E5.1 G5.2 E5.1|D5.2 B4.1 G4.3|A4.2 C5.1 B4.2 A4.1|G4.3 -.3', c: 'G C G D C G Am+D G' },
    B: { m: 'G5.2 F#5.1 E5.2 B4.1|C5.3 E5.3|D5.2 E5.1 D5.2 B4.1|A4.5 -.1|G5.2 F#5.1 E5.2 B4.1|C5.2 D5.1 E5.2 G5.1|F#5.2 E5.1 D5.2 A4.1|G4.3 -.3', c: 'Em C G D Em C D G' } } },
  market: { bar: 8, beat: 0.31, style: 'walk', lead: ['box', 'guitar'], pad: 0.5, form: 'IABA', parts: {
    I: { m: '-.8', c: 'C' },
    A: { m: 'G4.2 C5.2 E5.3 D5.1|B4.4 D5.4|C5.2 B4.1 A4.1 E4.4|G4.6 -.2|G4.2 C5.2 E5.3 G5.1|D5.4 B4.4|C5.2 A4.2 B4.1 A4.1 F#4.2|G4.6 -.2', c: 'C G Am Em C G Am+D G' },
    B: { m: 'F#5.3 E5.1 D5.2 A4.2|B4.4 E5.4|E5.3 D5.1 C5.2 G4.2|B4.6 -.2|A4.2 D5.2 F#5.3 E5.1|G5.4 E5.4|E5.2 C5.2 D5.1 C5.1 A4.2|G4.6 -.2', c: 'D Em C G D Em C+D G' } } },
  smoke: { bar: 6, beat: 0.43, style: 'roll', lead: ['box', 'guitar', 'flute'], pad: 0.8, form: 'IAB', parts: {
    I: { m: '-.6|-.6', c: 'Am7 Am7' },
    A: { m: 'E5.4 C5.2|D5.3 C5.1 A4.2|B4.4 G4.2|E4.4 G4.2|B4.2 C5.2 E5.2|D5.4 B4.2|C5.3 B4.1 A4.2|B4.6', c: 'Am D7 G Em C^ G/B Am7 Em' },
    B: { m: 'G5.4 E5.2|F#5.3 E5.1 D5.2|E5.4 B4.2|D5.6|C5.2 D5.2 E5.2|E5.3 D5.1 C5.2|A4.4 F#4.2|G4.6', c: 'C D Em G/B Am7 C D G' } } },
  home: { bar: 6, beat: 0.4, style: 'roll', lead: ['guitar', 'flute'], pad: 0.8, form: 'IAB', from: 'quay' },
  dawn: { bar: 6, beat: 0.43, style: 'rise', lead: ['flute', 'guitar'], pad: 1, form: 'IAB', parts: {
    I: { m: '-.6|-.6|-.6|-.6', c: 'G C/G G C/G' },
    A: { m: 'G4.2 E5.3 D5.1|B4.6|C5.2 E5.3 D5.1|B4.6|A4.2 C5.2 E5.2|G5.6|F#5.3 E5.1 D5.2|D5.6', c: 'G G/B C G Am C D Ds' },
    B: { m: 'G5.4 D5.2|E5.4 C5.2|B4.4 D5.2|G4.6', c: 'G C G/D G' } } },
  mist: { bar: 6, beat: 0.44, style: 'rise', lead: ['flute', 'guitar'], pad: 1, form: 'IAB', parts: {
    I: { m: '-.6|-.6|-.6|-.6', c: 'C G/B Am7 G' },
    A: { m: '-.2 G4.2 C5.2|D5.4 B4.2|C5.2 E5.4|B4.6|-.2 C5.2 E5.2|G5.4 D5.2|F#5.2 E5.2 D5.2|D5.6', c: 'C G/B Am Em C G D Ds' },
    B: { m: 'G5.4 E5.2|E5.4 C5.2|D5.2 A4.4|G4.6', c: 'Em C D G' } } },
  tide: { bar: 6, beat: 0.5, style: 'still', lead: ['bell'], pad: 0.9, form: 'AB', parts: {
    A: { m: 'B5.2 G5.4|-.6|E5.2 G5.2 B5.2|G5.4 -.2|D6.4 B5.2|-.6|A5.3 F#5.3|-.6', c: 'Em Em C^ C^ G G D D' },
    B: { m: 'G5.2 B5.2 E6.2|D6.6|C6.4 G5.2|E5.6|C6.2 A5.4|G5.6|A5.3 F#5.3|G5.6', c: 'Em Em7 C C Am7 Em Ds+D G' } } },
  night: { bar: 6, beat: 0.5, style: 'still', lead: ['bell'], pad: 0.9, form: 'AB', parts: {
    A: { m: 'D6.4 B5.2|-.6|G5.2 B5.4|-.6|E6.4 D6.2|B5.4 -.2|A5.6|-.6', c: 'G G Em7 Em7 C^ C^ Ds D' },
    B: { m: 'G5.2 E6.3 D6.1|B5.6|C6.2 E6.4|-.6|C6.3 B5.1 A5.2|G5.6|F#5.4 A5.2|G5.6', c: 'G G/B C C Am7 Em D G' } } },
  storm: { bar: 8, beat: 0.52, style: 'low', lead: ['box'], pad: 1, down: 12, form: 'A', parts: {
    A: { m: 'B4.6 C5.2|B4.6 -.2|G4.4 E5.4|B4.6 -.2|C5.4 B4.2 A4.2|G4.6 -.2|F#4.4 B4.4|E4.8', c: 'Em Em C Em Am Em Bm Em' } } },
};
// What fits which time. The first one of the day is the tune of the harbor.
export const MOODS = { dawn: ['dawn', 'mist'], day: ['quay', 'nets', 'west', 'ferry', 'gulls', 'market'], evening: ['lights', 'smoke', 'home'], night: ['night', 'tide'], fog: ['mist', 'tide'], storm: ['storm'] };
// Seconds of quiet after a tune: from, to.
export const REST = { dawn: [9, 15], day: [22, 40], evening: [12, 22], night: [14, 26], fog: [16, 28], storm: [14, 24] };
export const moodAt = (hour, sky) => sky === 'storm' ? 'storm' : sky === 'fog' ? 'fog' : hour >= 5 && hour < 8 ? 'dawn' : hour >= 8 && hour < 17 ? 'day' : hour >= 17 && hour < 21 ? 'evening' : 'night';

const near = (pc, at) => { let m = at + ((pc - at) % 12 + 12) % 12; return m - at > 6 ? m - 12 : m; };
// Three notes of the chord as close as possible to the three before.
const voice = (pcs, last) => { const out = []; for (const pc of pcs) out.push(near(pc, last)); return out.sort((a, b) => a - b).map((n, i, l) => i && n - l[i - 1] < 1 ? n + 12 : n).sort((a, b) => a - b); };

/* The notes of a tune as they are played: { len, notes: [{ t, d, n: midi, v: loudness 0..1, i: instrument }], chords: [{ t, pcs, bass }], cuts: the seconds at which it may end early }.
   size 0..1: how far the harbor has grown; new voices join with it. */
export function score(id, { size = 1, rnd = Math.random, lead = null } = {}) {
  const T = TUNES[id], parts = T.parts || TUNES[T.from].parts, form = [...T.form], notes = [], chords = [], cuts = [], pick = l => l[Math.floor(rnd() * l.length) % l.length], down = T.down || 0, bars = form.reduce((n, k) => n + parts[k].c.split(' ').length, 0);
  // The last two bars slow down a little.
  const slow = u => { const from = (bars - 2) * T.bar; return u <= from ? u * T.beat : (from + (u - from) + ((u - from) ** 2) * 0.09 / T.bar) * T.beat; };
  const add = (i, u, len, n, v, late = 0) => notes.push({ i, n, v: Math.max(0.05, Math.min(1, v * (0.94 + rnd() * 0.12))), t: Math.max(0, slow(u) + late + (rnd() - 0.5) * 0.014), d: Math.max(0.08, slow(u + len) - slow(u)) });
  const lay = (from, to, V, v) => { for (const n of V) add('pad', from, to - from, n, v); };
  let u = 0, mid = 59, held = null, last = null; const voices = T.lead.filter(i => i !== 'box' || size > 0.2 || T.lead.length === 1);
  form.forEach((k, at) => {
    const P = parts[k], M = P.m.split('|'), H = P.c.split(' '), again = form.indexOf(k) < at, end = at === form.length - 1, who = lead || (T.lead.length === 1 ? T.lead[0] : pick(voices.length > 1 ? voices.filter(i => i !== last) : voices)); last = who; if (at) cuts.push(slow(u));
    M.forEach((bar, b) => {
      const two = H[b].split('+'), S = two.map(chord), half = T.bar / S.length, fin = end && b === M.length - 1;
      S.forEach((C, j) => {
        const from = u + j * half, V = voice(C.pcs, mid); mid = Math.max(55, Math.min(63, Math.round(V.reduce((a, n) => a + n, 0) / 3))); chords.push({ t: slow(from), pcs: C.pcs, bass: C.bass });
        // Soft chords: a chord that stays is held.
        const key = two[j]; if (held && held.key === key) held.to = from + half; else { if (held) lay(held.from, held.to, held.V, held.v); held = { key, from, to: from + half, V: V.map(n => n - down), v: T.pad * (size > 0.1 ? 0.8 : 0.55) }; }
        guitar(T.style, from, half, near(C.bass, 45), V, fin, j);
      });
      // The tune. Louder towards the middle of a line, and a second voice below it when the harbor has grown.
      let at8 = 0; const arc = 0.72 + 0.2 * Math.sin((b % 8 + 0.5) / 8 * Math.PI); for (const w of bar.split(' ')) {
        const [name, l] = w.split('.'), len = +l; if (name !== '-') {
          const n = midi(name) - down, C = S[Math.min(S.length - 1, Math.floor(at8 / half))], v = arc * (at8 ? 0.9 : 1); add(who, u + at8, len * (who === 'guitar' || who === 'bell' ? 1.6 : 0.96), n, v, 0.012);
          if (again && who !== 'bell' && len > 2 && rnd() < 0.3) notes.push({ i: who, n: up(n), v: v * 0.55, t: Math.max(0, slow(u + at8) - 0.075), d: 0.07 });      // a short note before it, the second time
          if (size > 0.45 && (again || end) && len > 1 && who !== 'bell' && id !== 'dawn') { const low = under(n, C.pcs); if (low) add(who === 'guitar' ? 'flute' : 'guitar', u + at8, len * 1.1, low, v * 0.5, 0.02); }
        } at8 += len;
      }
      u += T.bar;
    });
  });
  if (held) lay(held.from, held.to, held.V, held.v); const len = slow(u);
  // A string that does not belong to the next chord is stopped when that chord comes.
  for (const n of notes) if (n.i !== 'pad') { const next = chords.find(c => c.t > n.t + 0.1); if (next && n.t + n.d > next.t + 0.1 && !next.pcs.includes(n.n % 12)) n.d = Math.max(0.12, next.t + 0.06 - n.t); }
  notes.sort((a, b) => a.t - b.t); return { id, len: len + 2.6, notes, chords, cuts, bar: T.bar * T.beat };

  function guitar(style, from, half, bass, V, fin, j) {
    const [a, b, c] = V, G = (x, l, n, v, late = 0) => add('guitar', from + x, l, n, v * (n < 52 ? 0.62 : 0.74), late); if (fin) { [bass, a, b, c, a + 12].forEach((n, i) => G(0, T.bar, n, 0.5 - i * 0.03, i * 0.07)); return; }
    if (style === 'waltz') { G(0, 4, bass, 0.5); if (half < 4) return; for (const [x, v] of [[2, 0.32], [4, 0.27]]) [a, b, c].slice(size > 0.7 ? 0 : 1).forEach((n, i) => G(x, 2, n, v, i * 0.012)); }
    else if (style === 'roll') [[0, bass, 0.5], [1, a, 0.27], [2, b, 0.3], [3, c, 0.34], [4, b, 0.27], [5, a, 0.24]].forEach(([x, n, v]) => x < half && G(x, 3, n, v));
    else if (style === 'sway') { G(0, 3, bass, 0.5); if (half > 2) { G(1, 1.5, b, 0.24); G(2, 1.5, c, 0.3); } if (half > 3) { G(3, 3, near((bass + 7) % 12, 47), 0.38); G(4, 1.5, b, 0.22); G(5, 1.5, c, 0.28); } }
    else if (style === 'walk') [[0, bass, 0.5], [1, a, 0.24], [2, b, 0.3], [3, c, 0.27], [4, near((bass + 7) % 12, 47), 0.38], [5, a, 0.23], [6, c, 0.3], [7, b, 0.24]].forEach(([x, n, v]) => x < half && G(x, 3, n, v));
    else if (style === 'rise') { const L = [bass, a, b, c, a + 12, b + 12]; L.forEach((n, x) => x < half && G(x, 4, n, 0.42 - x * 0.02)); }
    else if (style === 'still') { if (!j && u / T.bar % 2 === 0) [bass + 12, a, c].forEach((n, i) => G(0, 6, n, 0.26, i * 0.16)); }
    else if (style === 'low') G(0, half, bass - (bass > 40 ? 12 : 0), 0.4);
  }
}
const SCALE = [0, 2, 4, 6, 7, 9, 11], inKey = n => SCALE.includes(((n % 12) + 12) % 12);
const up = n => { let m = n + 1; while (!inKey(m)) m++; return m; };
// A note of the chord below the tune, a third to a sixth away.
const under = (n, pcs) => { for (let k = 3; k <= 9; k++) if (pcs.includes(((n - k) % 12 + 12) % 12)) return n - k; return 0; };
// The next notes of a chord from a pitch in Hz upwards, for the small sounds of the game.
export function tones(pcs, hz, count) { const out = []; for (let n = Math.round(69 + 12 * Math.log2(hz / 440)); out.length < count && n < 108; n++) if (pcs.includes(n % 12)) out.push(440 * 2 ** ((n - 69) / 12)); return out; }

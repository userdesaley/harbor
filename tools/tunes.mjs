// The tunes on paper: every bar is full, everything stays in one key, the tune rests on its chords, nothing rubs for long, and a phone can play it. node tools/tunes.mjs
import { TUNES, MOODS, REST, score, chord, midi, moodAt, tones } from '../js/tunes.js';
const bad = [], note = m => { if (!bad.includes(m)) bad.push(m); }, KEY = [0, 2, 4, 6, 7, 9, 11], NAME = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], say = n => NAME[n % 12] + (Math.floor(n / 12) - 1); let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (const [id, T] of Object.entries(TUNES)) {
  const parts = T.parts || TUNES[T.from].parts; let strong = 0, fits = 0, wide = 0;
  for (const [k, P] of Object.entries(parts)) {
    const M = P.m.split('|'), H = P.c.split(' '); if (M.length !== H.length) note(`${id} ${k}: ${M.length} bars and ${H.length} chords`); let last = null, before = 0;
    M.forEach((bar, b) => { let at = 0; const C = H[b].split('+').map(chord); for (const w of bar.split(' ')) { const [name, l] = w.split('.'); if (name !== '-') { const n = midi(name), c = C[Math.min(C.length - 1, Math.floor(at / (T.bar / C.length)))]; if (!KEY.includes(n % 12)) note(`${id} ${k} bar ${b + 1}: ${name} is not in the key`); if (!at || +l >= 3) { strong++; if (c.pcs.includes(n % 12) || c.bass === n % 12) fits++; } if (last && Math.abs(n - last) > (before >= 4 ? 12 : 9)) wide++; last = n; before = 0; } before += +l; at += +l; } if (at !== T.bar) note(`${id} ${k} bar ${b + 1}: ${at} of ${T.bar}`); });
    for (const c of H.flatMap(x => x.split('+'))) for (const p of [...chord(c).pcs, chord(c).bass]) if (!KEY.includes(p)) note(`${id}: ${c} is not in the key`);
  }
  let most = 0, rub = 0, all = 0, len = [], low = 200, high = 0; const rubs = {};
  for (let r = 0; r < 24; r++) {
    const S = score(id, { size: r % 4 / 3, rnd }), N = S.notes; len.push(S.len); for (const n of N) { low = Math.min(low, n.n); high = Math.max(high, n.n); if (!(n.t >= 0 && n.d > 0 && n.v > 0 && n.v <= 1)) note(`${id}: a broken note`); if (n.t + n.d > S.len + 1) note(`${id}: a note after the end`); }
    for (let t = 0; t < S.len; t += 0.25) most = Math.max(most, N.filter(n => n.t <= t && n.t + n.d > t).length);
    // Two notes a half step apart (or a ninth) that sound together for longer than half a second.
    for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length && N[j].t < N[i].t + N[i].d; j++) { const both = Math.min(N[i].t + N[i].d, N[j].t + N[j].d) - N[j].t, gap = Math.abs(N[i].n - N[j].n); all++; if (both > 0.5 && (gap % 12 === 1 || gap === 11) && gap < 14) { rub++; const key = `${say(Math.min(N[i].n, N[j].n))}+${say(Math.max(N[i].n, N[j].n))} ${[N[i].i, N[j].i].sort()}`; rubs[key] = (rubs[key] || 0) + 1; } }
  }
  const mid = len.sort((a, b) => a - b)[len.length >> 1]; if (fits / strong < 0.72) note(`${id}: only ${Math.round(fits / strong * 100)}% of the strong notes rest on their chord`); if (rub / all > 0.012) note(`${id}: too much rubs, ${rub} of ${all}`); if (most > 14) note(`${id}: ${most} notes at once`); if (mid < 35 || mid > 80) note(`${id}: ${mid.toFixed(0)} s long`); if (wide) note(`${id}: ${wide} leaps wider than a sixth`);
  console.log(`${id.padEnd(7)} ${mid.toFixed(0)} s, ${say(low)} to ${say(high)}, ${most} notes at once, ${Math.round(fits / strong * 100)}% on the chord, rubs ${(rub / all * 100).toFixed(2)}%`, Object.entries(rubs).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e.join(' ')).join('; '));
}
for (const [m, L] of Object.entries(MOODS)) { if (!REST[m]) note(`${m}: no rest`); for (const t of L) if (!TUNES[t]) note(`${m}: ${t}`); } for (let h = 0; h < 24; h++) if (!MOODS[moodAt(h, 'clear')]) note(`hour ${h}`);
if (tones([7, 11, 2], 1175, 2).map(Math.round).join() !== '1175,1568') note('tones');
console.log(bad.length ? 'PROBLEMS\n' + bad.join('\n') : 'all fine'); if (bad.length) process.exitCode = 1;

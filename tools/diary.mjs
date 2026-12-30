// Reads the diary a player has given: where the time went, where nothing happened, what was refused, what nobody used, and what he wrote.
//   node tools/diary.mjs harbor-diary.txt
import fs from 'fs';
export function read(d) {
  const L = d.lines, of = k => L.filter(l => l[2] === k), days = L.filter(l => l[2] === 'day' || l[2] === 'part').map(l => ({ at: l[0], day: l[1], ...l[3] })), sum = (o, x) => { for (const k in x) o[k] = (o[k] || 0) + x[k]; return o; }, count = l => Object.entries(l.reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {})).sort((a, b) => b[1] - a[1]);
  const pages = days.reduce((o, x) => sum(o, x.pages), {}), speed = days.reduce((o, x) => sum(o, x.speed), {}), buttons = days.reduce((o, x) => sum(o, x.buttons), {}), add = k => days.reduce((n, x) => n + (x[k] || 0), 0), C = of('contract');
  return { minutes: d.t / 60, sessions: of('start'), leaves: of('leave'), days, pages, speed, buttons, hand: add('hand'), repeat: add('repeat'), wait: add('wait'), real: add('seconds'), press: add('press'), quiet: of('quiet').sort((a, b) => b[3] - a[3]), refused: count(of('refused').map(l => l[3])), notes: of('note'), stages: of('stage'), guide: [...of('beginning'), ...of('guide')].sort((a, b) => a[0] - b[0]),
    bold: C.filter(l => l[3] === 'accepted' && l[5] === 'bold').length, safe: C.filter(l => l[3] === 'accepted' && l[5] === 'safe').length, done: C.filter(l => l[3] === 'done').length, failed: C.filter(l => l[3] === 'failed').length, slow: days.filter(x => x.fps && x.fps < 30) };
}
if (process.argv[1]?.endsWith('diary.mjs')) {
  const R = read(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))), m = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`, top = (o, n = 12) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n), pc = v => `${Math.round(v / (R.real || 1) * 100)}%`, say = (t, l) => { console.log(`\n${t}`); for (const x of l) console.log('  ' + x); };
  console.log(`${R.minutes.toFixed(0)} minutes in ${R.sessions.length} sessions, ${R.press} presses, ${(R.press / (R.real / 60 || 1)).toFixed(1)} a minute`);
  say('Notes of the player', R.notes.map(l => `${m(l[0])} day ${l[1]} (${l[4]}, ${l[5] || 'the harbor'}): ${l[3]}`)); say('Sessions', R.sessions.map(l => `${m(l[0])} day ${l[1]}: ${l.slice(3).filter(Boolean).join(', ')}`)); say('Left while', R.leaves.map(l => `${m(l[0])} day ${l[1]}: ${l.slice(3).filter(Boolean).join(', ')}`));
  say('Speed of the clock', top(R.speed).map(([k, v]) => `${k}x  ${m(v)}  ${pc(v)}`)); say('Pages, time spent', top(R.pages, 20).map(([k, v]) => `${m(v).padStart(6)}  ${pc(v).padStart(4)}  ${k}`)); say('Longest stretches without a touch', R.quiet.slice(0, 10).map(l => `${l[3]} s, at ${m(l[0])}, day ${l[1]}, ${l[4]}, ${l[5]}`));
  say('Refused', R.refused.slice(0, 15).map(([k, n]) => `${n}x ${k}`)); say('Learning', R.guide.map(l => `${m(l[0])} ${l[2]} ${l.slice(3).join(' ')}`)); say('Stages', R.stages.map(l => `stage ${l[3]} after ${m(l[0])}, day ${l[1]}`));
  say('Work', [`${R.hand} trips sent by hand, ${R.repeat} on Repeat; a boat waited for the player during ${pc(R.wait)} of the time`, `contracts: ${R.safe} safe, ${R.bold} bold, ${R.done} done, ${R.failed} failed`]); say('Buttons', top(R.buttons, 25).map(([k, n]) => `${String(n).padStart(4)}  ${k}`)); if (R.slow.length) say('Slow pictures', R.slow.map(x => `day ${x.day}: ${x.fps} a second`));
  say('Days', R.days.map(x => `day ${x.day}: ${m(x.seconds)} played, net ${x.net ?? '-'}, money ${x.money}, stars ${x.rep}, ${x.boats} boats, ${x.press} presses, at least ${x.fps ?? '-'} fps`));
}

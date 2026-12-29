// When does which first word come? Two test players live in a few harbors, and the list shows every first word with its day.
// node tools/words.mjs [harbors] [days]   Fails when a word comes twice, two come in the same hour, or too many on one day.
import { Bot } from './bots.mjs';
import { INTROS, TIPS } from '../js/content.js';
const seeds = +(process.argv[2] || 3), days = +(process.argv[3] || 30), first = {}, most = []; let bad = 0;
for (const style of ['plan', 'lazy']) for (let seed = 1; seed <= seeds; seed++) {
  const bot = new Bot(style, seed), { sim } = bot, said = [], day = {}; let last = -99;
  const heard = (k, t) => { const d = sim.s.now / 1440 + 1; if (said.includes(k)) { bad++; console.log(`BAD ${k} is said twice`); } said.push(k); (first[k] ||= []).push(d); day[Math.floor(d)] = (day[Math.floor(d)] || 0) + 1; if (t.length > 260) { bad++; console.log(`BAD ${k} is too long: ${t.length}`); } };
  sim.on('word', e => { if (!e.intro) return; heard(e.intro, e.text); if (sim.s.now === last) { bad++; console.log(`BAD two words at once: ${e.intro}`); } last = sim.s.now; }); sim.on('tip', e => heard(`tip ${e.key}`, e.text));
  bot.play(days); most.push(Math.max(...Object.values(day))); if (seed === 1) console.log(`${style} ${seed}: ${said.join(' ')} | tier ${sim.s.tier} on day ${sim.day()}, most on one day ${Math.max(...Object.values(day))}`);
}
const all = [...Object.keys(INTROS), ...Object.keys(TIPS).map(k => `tip ${k}`)].map(k => [k, first[k] || []]).sort((a, b) => (a[1].length ? Math.min(...a[1]) : 999) - (b[1].length ? Math.min(...b[1]) : 999));
for (const [k, L] of all) console.log(k.padEnd(16), String(L.length).padStart(3), 'times', L.length ? `day ${Math.min(...L).toFixed(1)} to ${Math.max(...L).toFixed(1)}, middle ${[...L].sort((a, b) => a - b)[L.length >> 1].toFixed(1)}` : 'never');
if (Math.max(...most) > 6) { bad++; console.log('BAD too many on one day', most.join(' ')); } console.log(bad ? `${bad} problems` : 'all fine');

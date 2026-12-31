// How evenly the harbor speaks: plays the real rules with an automatic player and listens to what the page would show, with the real queue (teller.js, news.js).
//   node tools/flow.mjs [days=20] [seeds=1,2,3,4] [style=plan] [size=phone|desk]
// While the guide runs, its own steps fill the time: silences count from its end on. The automatic player presses at once and reads for about as long as a message stays, so its numbers are only a yardstick to compare one version with another.
import { Bot } from './bots.mjs';
import { Teller } from '../js/teller.js';
import { news } from '../js/news.js';
import { clamp } from '../js/dom.js';

const [days = 20, seeds = '1,2,3,4', style = 'plan', size = 'phone'] = process.argv.slice(2), DAY = 1440;
const q = (L, p) => [...L].sort((a, b) => a - b)[Math.min(L.length - 1, Math.floor(L.length * p))] || 0, sum = L => L.reduce((a, b) => a + b, 0), pc = v => `${Math.round(100 * v)}%`;
const all = { gaps: [], wait: [], kinds: {}, life: 0, days: 0, real: 0, stale: 0, by: Array(24).fill(0) };

function harbor(seed) {
  const bot = new Bot(style, seed), { sim } = bot, small = size === 'phone'; let real = 0, last = 0, acting = true;
  const shown = [], noop = () => {}, app = new Proxy({ playing: true, guided: null, phone: null }, { get: (o, k) => k in o ? o[k] : noop });
  const show = n => { const g = real - last; if (all.first && !sim.learning()) all.gaps.push(g); all.first = true; last = real; all.kinds[n.what || n.kind || 'card'] = (all.kinds[n.what || n.kind || 'card'] || 0) + 1; all.by[Math.floor(sim.s.now / 60 % 24)]++; if (n.asked !== undefined) all.wait.push(real - n.asked); };
  const ui = {
    till: { take: noop, contract: noop, spoil: noop }, sim, app, teller: new Teller(), unseen: new Set(), home: new Map(), notices: [], queue: [], tale: null, small,
    float: noop, openDrawer: noop, show: noop, showFind: noop, build: noop, weather: noop, openToday: noop, showRival: noop, refuse: noop, accepted: noop, stored: () => '', leads: () => true, moreOf: () => '',
    direct: () => acting || sim.learning(),
    notice(n) { const old = n.key && this.notices.find(o => o.key === n.key), life = n.life || (n.long ? 30 : n.act ? 12 : clamp(3 + (n.text || '').length * 0.06, 5, 12)); if (old) Object.assign(old, n, { left: life }); else this.notices.push({ ...n, left: life }); this.teller.told(); if (!acting) show(n); },
    tell(n, rank, ok) { if (!n.card && (this.direct() || n.key && this.notices.some(o => o.key === n.key))) return this.notice(n); this.teller.offer({ asked: real, ...n }, rank, ok); },
    said(key) { return this.notices.find(n => n.key === key) || this.teller.find(n => n.key === key); }, heard(text) { return this.notices.find(n => n.text === text) || this.teller.find(n => n.text === text); },
    unsay(key) { this.notices = this.notices.filter(n => n.key !== key); this.teller.drop(n => n.key === key); },
    deal(id) { this.unseen.delete(id); this.teller.told(); if (!acting) show({ what: 'card' }); this.notices.push({ key: id, left: 12 }); }, closed(id) { this.unseen.delete(id); this.teller.drop(n => n.card === id); },
  };
  news(ui);
  const advance = sim.advance.bind(sim), step = sim._step.bind(sim); let hush = 0, dealt = -99; sim.on('card', () => { dealt = real; });
  sim.advance = m => { acting = false; advance(m); acting = true; };
  // One game minute is 1 / 1.8 seconds by day and 1 / 3 in the evening; from 22:00 to 05:30 the clock runs four times as fast while nothing is to decide (nightly in main.js).
  sim._step = now => {
    const h = now / 60 % 24, dark = h >= 22 || h < 5.5, fast = dark && !sim.learning() && real - dealt > 20 && !sim.s.cards.some(c => c.kind === 'urgent') && !sim.waiting().length, dt = 1 / (fast ? 12 : h < 6 || h >= 20 ? 3 : 1.8); real += dt; if (sim.learning()) last = real; if (dark) all.dark = (all.dark || 0) + dt; all.days += 1 / DAY; const r = step(now);
    for (const n of ui.notices) n.left -= dt; ui.notices = ui.notices.filter(n => n.left > 0);
    const n = ui.teller.next(dt, true, !small || !ui.notices.length); if (n) { if (n.card) { ui.deal(n.card); all.wait.push(real - n.asked); } else { ui.notice(n); } }
    hush = ui.teller.quiet; if (hush >= 40 && !sim.learning()) { all.life++; ui.teller.since = 0; const g = real - last; (all.both ??= []).push(g); last = real; }
    return r;
  };
  bot.play(+days); all.real += real; all.stale += ui.teller.wait.length;
}
for (const s of seeds.split(',')) { all.first = false; harbor(+s); }
const G = all.gaps, T = sum(G) + sum(all.both || []), L = [...G, ...(all.both || [])];
console.log(`${style}, ${size}: ${all.days.toFixed(0)} days, ${(all.real / all.days / 60).toFixed(1)} minutes a day at normal speed, ${((all.dark || 0) / all.days).toFixed(0)} seconds of them between 22:00 and 05:30`);
console.log(`messages: ${(G.length / all.days).toFixed(1)} a day; ${pc(G.filter(g => g < 4).length / G.length)} come within 4 seconds of another one`);
console.log(`gap between two things that happen: median ${q(L, 0.5).toFixed(0)} s, 90% ${q(L, 0.9).toFixed(0)} s, longest ${Math.max(...L).toFixed(0)} s; ${pc(sum(L.filter(g => g > 60)) / T)} of the time lies in silences of more than a minute`);
console.log(`waited for a quiet moment: median ${q(all.wait, 0.5).toFixed(0)} s, 90% ${q(all.wait, 0.9).toFixed(0)} s, longest ${Math.max(0, ...all.wait).toFixed(0)} s; small things in quiet moments: ${(all.life / all.days).toFixed(1)} a day`);
console.log('by hour:', all.by.map((n, i) => `${i}:${(n / all.days).toFixed(1)}`).join(' '));
console.log('kinds a day:', Object.entries(all.kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / all.days).toFixed(1)}`).join(', '));

// The page of the morning: yesterday, the weather, the sea, guests and Vivian. Drawn from sim.today(); what is open on it lives in ui.todayState.
import * as D from './data.js';
import { WEATHER, giftText, RIVAL_LEVELS } from './content.js';
import { usd } from './sim.js';
import { h, icon, portrait, many, listed, at, pct, dayOf, lower, TYPE, SIZE } from './dom.js';

const DAY = 1440, HOUR = 60, MORNING = 6 * HOUR;
const pic = d => h('i', { class: `t-pic t-${d}` });
const heart = () => h('i', { class: 't-heart' }, '\u2665');
const swap = (text, on, label, fn, why = '') => h('label', { class: `t-switch${why ? ' off' : ''}`, title: why || label }, text && h('span', null, text),
  h('input', { type: 'checkbox', role: 'switch', checked: on, disabled: !!why, 'aria-label': label, onchange: fn }));


export function todayBox(ui) {
  const { sim } = ui, T = sim.today(), big = sim.s.tier > 1;
  const early = sim.s.now % DAY < MORNING + HOUR; if (ui.todayState?.day !== T.day) { const dry = early ? T.sea.filter(emptied) : []; ui.todayState = { day: T.day, open: null, asks: [], all: false, dry: dry.map(r => r.route), past: outcomes(sim, T, dry) }; }
  const left = [], idle = sim.s.boats.filter(b => sim.status(b.id).key === 'idle'), K = sim.s.contracts, jobs = K.active.length < sim.contractSlots() ? K.offers.length : 0;
  const go = (text, fn) => h('button', { type: 'button', class: 'link', key: text, onclick: () => { ui.closeDialog(); fn(); } }, text);
  if (big && !T.tomas && T.picks > 0 && T.asks.some(a => !a.door && a.berths.length)) left.push(`You can still welcome ${many(T.picks, 'guest')}.`);
  if (T.asks.some(a => a.door && a.berths.length)) left.push('Vivian\u2019s guest waits for a berth.');
  if (T.flag && !T.flag.let && T.flag.have < T.flag.n) left.push('Vivian waits for your answer.');
  if (idle.length) left.push(go(idle.length === 1 ? `${idle[0].name} has no orders.` : `${idle.length} boats have no orders.`, () => ui.showIdle()));
  if (jobs) left.push(go(K.offers[0].aim && jobs > 1 ? `${jobs} clients ask, choose one.` : `${many(jobs, 'contract')} on offer.`, () => ui.openDrawer('contracts')));
  const W = sim.s.wish; if (W && !W.pick && W.list.length) left.push(go('The town has wishes, choose one.', () => ui.openDrawer('locals')));
  // On a phone more than two reminders would take a quarter of the screen: they stand at the end of the page, and the line above the button leads there.
  const lots = ui.small && left.length > 2, show = () => ui.$dialog.querySelector('.t-left')?.scrollIntoView({ block: 'end', behavior: ui.app.settings.reduce ? 'auto' : 'smooth' });
  return [
    h('header', { class: 't-head', key: 'head' }, h('h1', null, `Day ${T.day}`), h('div', { class: 't-past' }, yesterday(T.yesterday, ui.todayState.past)), aim(ui)),
    h('div', { class: `t-body${big ? '' : ' one'}`, key: 'body' }, sky(sim, T), !big && spoken(ui, T),
      big && T.flag && vivian(ui, T), sea(ui, T), big && h('div', { class: 't-side', key: 'side' }, guests(ui, T), spoken(ui, T)),
      lots && h('ul', { class: 't-left', key: 'left' }, left.map((x, i) => h('li', { key: `l${i}` }, x)))),
    h('footer', { class: 't-foot', key: 'foot' }, h('p', null, lots ? h('button', { type: 'button', class: 'link', key: 'more', onclick: show }, `${left.length} things are still open.`) : left.length ? left.flatMap((x, i) => i ? [' ', x] : [x]) : 'Nothing else to decide now.'), ui.btn(early ? 'Start the day' : 'Go on', () => ui.endToday(early), { cls: 'main', key: 'go' })),
  ];
}

// The next stage and the goals nearest to it; leads to the whole list.
function aim(ui) {
  const g = ui.sim.goal(), W = ui.sim.s.wish; if (!g) return null; const near = ui.nearest(g).filter(i => !i.done).slice(0, 2);
  return h('button', { type: 'button', class: 't-aim', key: 'aim', title: 'Open the goals', onclick: () => { ui.closeDialog(); ui.openDrawer('goals'); } }, h('b', null, `Next: ${g.name}`), h('span', null, `${Math.min(g.need, g.items.filter(i => i.done).length)} of ${g.need} goals done`), h('small', null, near.map(i => `${i.label} ${ui.amount(i)}`).join(', ')), W && W.pick && h('small', { class: 't-wish' }, `Town: ${ui.sim.wishText(W.list.find(o => o.kind === W.pick))}, ${W.done ? 'done' : `${Math.floor(W.have)} so far`}`));
}

/* ---------- yesterday ---------- */
// What came of the choices of yesterday. about = the name a line is about, so that nothing is said twice.
function outcomes(sim, T, dry) {
  const s = sim.s, today = (T.day - 1) * DAY, six = today + MORNING, out = [], add = (good, about, text) => out.push({ good, about, text });
  const won = s.log.find(l => l.t >= six - DAY && / turned back/.test(l.text)); if (won) add(true, 'Vivian', won.text);
  for (const [r, end] of Object.entries(s.black)) if (end - D.RIVAL.days * DAY === six - DAY) { const G = T.asks.find(a => a.door); add(false, 'Vivian', `Vivian has ${sim.sea(r).place} until day ${dayOf(end)}.${G ? ` Her guest ${G.name} asks for a berth.` : ''}`); }
  const took = s.log.find(l => l.t >= six - DAY && /^Vivian (sells cheap fish|talked to your client)|moves to Vivian/.test(l.text)); if (took) add(false, 'Vivian', took.text);
  const sad = [];
  for (const v of s.visitors) {
    const came = v.leaveAt === null ? T.tomas ? six : six - 1 : v.leaveAt - v.stay; if (!v.fee || !v.wish || came < six - DAY || came >= six) continue;
    if (!v.happy) { sad.push(v); continue; }
    add(true, v.name, `${v.name} got her wish and paid ${pct(D.GUESTS.happy - 1)} more: ${usd(v.fee)}.`);
  }
  const sum = sad.reduce((n, v) => n + v.fee, 0); if (sad.length) add(null, sad[0].name, `${sad.length > 1 ? `${sad.length} guests did not get their wish and paid` : `${sad[0].name} did not get her wish and paid`} ${usd(sum)}, not ${usd(sum * D.GUESTS.happy)}.`);
  for (const r of dry) add(false, r.place, `All good trips at ${r.place} were taken, so only ${r.have} came back.`);
  return out;
}
// Nobody left a trip there last night. A place where only one comes back anyway does not count.
const emptied = r => !r.black && r.grow > D.SEA.empty && r.have === D.SEA.empty + D.SEA.gift * r.gifts;
function yesterday(Y, past) {
  if (!Y) return h('p', null, 'The first morning in your harbor.');
  const marks = [Y.best && { good: true, text: Y.best }, Y.worst && { good: false, text: Y.worst }].filter(m => m && !past.some(o => m.text.includes(o.about))), all = [...past, ...marks].slice(0, 4);
  return [h('p', null, 'Yesterday you ', Y.net < 0 ? 'lost ' : 'earned ', h('b', { class: Y.net < 0 ? 'neg' : '' }, usd(Math.abs(Y.net))), Y.invested > 0 && ` and spent ${usd(Y.invested)} on boats and buildings`, '.'),
    all.length > 0 && h('p', { class: 't-marks' }, all.map(m => h('span', { class: m.good === null ? 'even' : m.good ? 'ok' : 'warn' }, icon(m.good === null ? 'info' : m.good ? 'good' : 'warn'), m.text)))];
}

// The newest message; the others after a click.
const others = T => T.words.filter(w => w.face !== 'vivian');
function moreWords(ui, T) { const S = ui.todayState, n = others(T).length - 1; return n > 0 && !S.words && ui.btn(`${n} more ${n > 1 ? 'messages' : 'message'}`, () => { S.words = true; ui.held = null; ui.drawDialog(); ui.$dialog.querySelector('.t-words')?.scrollIntoView({ block: 'nearest' }); }, { key: 'more', cls: 'quiet small' }); }
function spoken(ui, T) { const words = others(T), S = ui.todayState; return words.length ? h('div', { class: 't-words', key: 'words' }, ui.sim.s.tier < 2 && moreWords(ui, T), words.slice(S.words ? 0 : -1).map(w => h('p', { class: 'named' }, portrait(w.face, 'small'), h('span', null, h('b', null, `${w.name}: `), w.text)))) : null; }

/* ---------- weather ---------- */
function sky(sim, T) {
  const now = sim.s.now, list = [], long = t => h('i', { class: 't-long' }, t);
  for (const w of T.weather) { const p = list.at(-1); if (p && p.state === w.state && p.sure === w.sure) p.to = w.to; else list.push({ ...w }); }
  const end = list.at(-1).to, days = []; for (let a = now; a < end;) { const b = Math.min(end, Math.floor(a / DAY) * DAY + DAY); days.push([a, b]); a = b; }
  const name = d => d === T.day ? 'Today' : d === T.day + 1 ? 'Tomorrow' : `Day ${d}`, clock = m => m % DAY ? at(m) : 'midnight';
  const label = w => !w.state ? ['Not known', long(' yet')] : w.sure ? WEATHER[w.state].label : [long('Maybe '), h('span', null, WEATHER[w.state].label)];
  const when = w => !w.state && !sim.level('office') ? long(sim.s.tier > 1 ? 'An office sees further' : 'Nobody can tell so far ahead') : w.from <= now ? [long('until '), h('i', { class: 't-short' }, 'to '), clock(w.to), dayOf(w.to) > T.day + (w.to % DAY ? 0 : 1) && long(' tomorrow')] : [long('from '), clock(w.from)];
  return h('section', { class: 't-sky', key: 'sky', 'aria-label': 'Weather for the next 48 hours' },
    h('div', { class: 't-days', 'aria-hidden': 'true' }, days.map(([a, b]) => h('span', { style: `flex:${b - a} 1 0` }, name(dayOf(a))))),
    h('ol', { class: 't-wx' }, list.map(w => h('li', { class: `t-${w.state || 'none'}${w.sure ? '' : ' maybe'}`, style: `flex:${w.to - w.from} 1 0`, title: `${w.state ? `${w.sure ? '' : 'Maybe '}${WEATHER[w.state].label}` : 'Not known yet'}, ${name(dayOf(w.from))} ${at(w.from)} to ${sim.at(w.to)}` },
      h('div', null, icon(w.state ? w.look === 'cloudy' ? 'cloudy' : w.state : 'ask'), h('span', null, h('b', null, label(w)), h('small', null, when(w))))))),
    h('p', null, meaning(sim, T, list.filter(w => w.sure && w.from < now + DAY))));
}
// What the weather of today does to the trips of this harbor, the hardest first.
function meaning(sim, T, list) {
  const now = sim.s.now, light = sim.level('lighttower') > 0, find = k => list.find(w => w.state === k), S = find('storm'), R = find('rough'), F = find('fog'), day = m => dayOf(m) - dayOf(now);
  const clock = m => m % DAY ? sim.at(m) : day(m) < 2 ? 'midnight' : 'midnight tomorrow';
  const span = w => w.from <= now ? `until ${clock(w.to)}` : day(w.from) === 1 && w.from % DAY === 0 && w.to - w.from >= DAY ? 'all day tomorrow' : day(w.from) === 1 && day(w.to) === 1 && w.from % DAY ? `tomorrow from ${at(w.from)} to ${at(w.to)}` : `from ${clock(w.from)} to ${clock(w.to)}`;
  const pay = r => sim._roughPay(r.route, 'rough'), own = r => D.ROUTES[r.route].lots || T.sea.some(q => q !== r && q.place === r.place), pays = [...new Set(T.sea.map(pay))].filter(k => k !== 1).sort((a, b) => a - b);
  const rough = pays.flatMap(k => { const l = T.sea.filter(r => pay(r) === k), far = l.filter(r => !own(r)).map(r => r.place), jobs = l.filter(own).map(r => lower(r.label)); return [far.length && `trips to ${listed(far)} pay ${pct(k)}`, jobs.length && `${listed(jobs)} ${jobs.length > 1 ? 'pay' : 'pays'} ${pct(k)}`]; }).filter(Boolean);
  const out = [S && `Storm ${span(S)}: ${light ? 'passenger boats stay in port. The harbor light brings the others home safely.' : `passenger boats and boats on Repeat wait in port. A boat it catches at sea gets ${pct(D.STORM.pay)} of her pay and is badly worn.`}`,
    R && `Rough sea ${span(R)}: ${rough.length ? listed(rough) : 'your trips pay as always'}.`, F && `Fog ${span(F)}: every trip takes longer.`].filter(Boolean);
  return out.length ? out.join(' ') : 'Calm all day: far trips pay in full, and nothing holds your boats back.';
}

/* ---------- the sea ---------- */
// From stage 2 on the places are folded: one line says what matters today, one switch works for all boats on Repeat.
const repeats = (sim, route) => sim.s.boats.some(b => b.order.repeat && (b.order.route === route || b.order.route === 'either' && D.BOATS[b.type].routes.includes(route)));
function seaLine(ui, T, jobs, due) {
  const { sim } = ui, S = ui.todayState, open = T.sea.filter(r => !r.black), mine = open.filter(r => repeats(sim, r.route)), all = mine.length > 0 && mine.every(r => r.strip), out = T.sea.filter(r => r.black).map(r => r.place), dry = T.sea.filter(r => S.dry.includes(r.route)).map(r => r.place), V = T.flag;
  const news = [out.length > 0 && [pic('flag'), `Vivian is at ${listed([...new Set(out)])}: half pay.`], V && V.kind === 'place' && !V.deal && V.have < V.n && [pic('flag'), `Vivian comes to ${V.place} ${dayOf(V.at) > T.day ? 'tomorrow' : 'today'} at noon.`],
    ...open.filter(r => r.busy).map(r => [icon('star'), `${r.place}: ${r.busy.text}`]), dry.length > 0 && [icon('warn'), `Emptied yesterday: ${listed([...new Set(dry)])}. Few trips there today.`], ...jobs.filter(j => j.route).map(j => [icon('contracts'), `${j.title}: ${Math.ceil(j.need - j.have)} to go, due ${due(j)}.`])].filter(Boolean);
  return h('div', { class: 't-fold', key: 'fold' }, news.length > 0 && h('ul', { class: 't-news' }, news.map((n, i) => h('li', { key: `n${i}` }, n))),
    mine.length > 0 && swap('Take all good trips today', all, 'All boats on Repeat take the last good trip too, at every place', e => { for (const r of mine) sim.setStrip(r.route, e.target.checked); ui.app.play('click'); ui.dirty = true; }),
    mine.length > 0 && h('small', null, all ? 'More money today, fewer trips tomorrow.' : mine.some(r => r.strip) ? `All taken today at ${listed([...new Set(mine.filter(r => r.strip).map(r => r.place))])}. Elsewhere one stays, so that more come back.` : 'Your boats leave one at every place, so that more come back.'));
}
function sea(ui, T) {
  const { sim } = ui, S = ui.todayState, jobs = T.jobs.map(j => ({ ...j, route: sim.s.contracts.active.find(c => c.id === j.id)?.route })), due = j => `${dayOf(j.due) > T.day ? 'tomorrow' : 'today'} at ${at(j.due)}`;
  const folds = sim.s.tier > 1, open = !folds || ui.seaOpen;
  return h('section', { class: `t-sea${T.flag || T.sea.length > 6 ? ' tight' : ''}${open ? '' : ' folded'}`, key: 'sea' },
    h('header', null, h('h2', null, 'At sea'), h('span', { class: 't-count' }, `${many(T.sea.reduce((n, r) => n + (r.black ? 0 : r.free), 0), 'good trip')}, ${many(sim.s.boats.length, 'boat')}`), folds && open && ui.btn('?', () => { S.help = !S.help; }, { cls: 'quiet t-ask', key: 'ask', label: 'What the dots mean', expanded: !!S.help }),
      folds && ui.btn(open ? 'Fold' : 'All places', () => { ui.seaOpen = !ui.seaOpen; }, { cls: 'small', key: 'places', expanded: open })),
    !open && seaLine(ui, T, jobs, due), open && [h('p', { class: 't-key', key: 'key' }, h('span', null, h('i', { class: 'dot on' }), 'A trip at full pay'), h('span', null, h('i', { class: 'dot on keep' }), 'Leave it for tomorrow'), h('span', null, h('i', { class: 'dot' }), 'Grows back')),
    (sim.s.tier < 2 || S.help) && h('p', { key: 'dots' }, `Every trip uses up one yellow dot. When none is left, trips there pay half. As long as the ringed dot stays, more come back tomorrow; without it only ${D.SEA.empty} does. Boats on Repeat leave it, unless you switch to \u201cTake all\u201d.`),
    h('ul', { key: 'places' }, T.sea.map(r => place(ui, T, r, jobs.find(j => j.route === r.route), due)))],
    jobs.filter(j => !j.route || !T.sea.some(r => r.route === j.route)).map(j => h('p', { class: 't-job', key: j.id }, icon('contracts'), `${j.title}: ${Math.ceil(j.need - j.have)} to go, due ${due(j)}.`)));
}
function place(ui, T, r, job, due) {
  const { sim } = ui, S = ui.todayState, V = T.flag?.route === r.route ? T.flag : null, noon = V && (dayOf(V.at) > T.day ? 'tomorrow' : 'today'), tight = T.flag || T.sea.length > 6, stays = V && !V.deal && V.have < V.n;
  const grown = Math.max(0, Math.min(r.max - (r.strip ? 0 : 1), (r.strip ? D.SEA.empty : r.grow) + D.SEA.gift * r.gifts)), dots = Math.min(r.free, 12), again = repeats(sim, r.route);
  const low = stays ? [pic('flag'), tight ? `Vivian, ${noon} noon` : `Vivian comes ${noon} at noon${noon === 'today' ? '. What you leave is hers' : ''}`] : !r.strip && S.dry.includes(r.route) ? `Only ${D.SEA.empty} came back: all were taken` : '';
  return h('li', { key: r.route, class: r.black ? 'black' : '' }, h('span', { class: 't-name' }, h('b', null, r.place), h('small', { class: T.sea.some(o => o !== r && o.place === r.place) ? 'twin' : '' }, sim.sea(r.route).label)),
    r.black ? h('span', { class: 't-mid' }, h('span', { class: 't-line' }, pic('flag'), h('b', null, 'Vivian is here')), h('small', null, `Half pay until day ${dayOf(r.black)}`))
      : h('span', { class: 't-mid' }, h('span', { class: 't-line', role: 'img', 'aria-label': many(r.free, 'good trip') }, Array.from({ length: Math.min(12, Math.max(r.max, dots)) }, (_, i) => h('i', { class: i >= dots ? 'dot' : i === dots - 1 && !r.strip ? 'dot on keep' : 'dot on' })), !r.free && h('small', null, 'none left')),
        h('small', { class: r.strip || low ? 't-low' : '' }, sim.resting(r.route) && h('b', null, 'Rests for Tomas '), r.busy && h('b', { class: 'busy' }, tight ? r.busy.short : r.busy.text), tight && r.busy && !r.busy.on && r.busy.leave > 0 && !low ? `leave up to ${r.busy.leave}` : low || r.strip && `Only ${grown} tomorrow` || `+${grown} tomorrow${r.gifts && !r.strip ? ', thanks to a guest' : ''}`)),
    r.black || (!again && !r.strip) ? h('span', { class: 't-switch' }) : swap(r.strip ? 'Take all' : 'Leave one', r.strip, `Take all good trips at ${r.place} today, ${lower(r.label)}`, e => { sim.setStrip(r.route, e.target.checked); ui.app.play('click'); ui.dirty = true; }, sim.whyNotSetStrip(r.route, !r.strip)),
    !tight && r.busy && !r.busy.on && r.busy.leave > 0 && h('small', { class: 't-why' }, `Leave ${r.busy.leave > 1 ? `up to ${r.busy.leave}` : 'one'} for tomorrow: then ${r.busy.leave > 1 ? 'they pay' : 'it pays'} ${r.busy.more}% more.`),
    r.strip && h('small', { class: 't-why' }, again ? 'More money today, less tomorrow. Good before a deadline, a storm or Vivian.' : 'None of your boats repeats this trip, so nothing changes yet.'),
    job && h('small', { class: 't-job' }, icon('contracts'), `Contract: ${Math.ceil(job.need - job.have)} more, due ${due(job)}`));
}

/* ---------- guests ---------- */
function guests(ui, T) {
  const { sim } = ui, S = ui.todayState; for (const a of T.asks) if (!S.asks.some(q => q.id === a.id)) S.asks.push(a);
  const morning = Math.floor((sim.s.now - MORNING) / DAY) * DAY + MORNING, all = sim.s.visitors.filter(v => v.nav.st !== 'out'), here = all.filter(v => v.fee > 0 && (v.leaveAt === null || v.leaveAt - v.stay >= morning)), older = all.filter(v => !here.includes(v)), came = [];
  const rows = S.asks.map(a => { const q = T.asks.find(x => x.id === a.id); if (q) return ask(ui, T, q); const v = here.find(x => x.name === a.name && x.type === a.type && !came.includes(x)); if (v) came.push(v); return v && welcomed(sim, v, a); });
  rows.unshift(here.filter(v => !came.includes(v)).map(v => welcomed(sim, v, null)));
  const any = T.asks.some(a => !a.door), gifts = [...new Set(older.map(v => v.gift).filter(g => g && g !== 'rep'))].map(g => lower(giftText(g)));
  return h('section', { class: 't-guests', key: 'guests' },
    h('header', null, h('h2', null, 'Guests'), h('span', { class: 't-count' }, !T.asks.length && !here.length ? 'Nobody asks for a berth today.' : T.picks > 0 ? any ? `You may welcome ${T.picks}${here.length ? ' more' : ''} today` : '' : 'Enough guests for today'), moreWords(ui, T),
      swap('Let Tomas choose', T.tomas, 'Let Tomas choose the guests. He takes the first on the list, into the first free berth.', e => { sim.setTomas(e.target.checked); S.open = null; ui.app.play('click'); ui.dirty = true; }, sim.whyNotSetTomas())),
    sim.rivalLevel() === 'strong' && h('p', { class: 'warn', key: 'drawn' }, 'Vivian is strong: she takes one of your guests every morning.'),
    T.tomas && h('p', null, 'Every morning Tomas takes the first on the list, into the first free berth. Easy, but guests who get their wish pay more.'),
    older.length > 0 && h('p', { key: 'older' }, `Still here: ${older.length > 3 ? many(older.length, 'guest') : listed(older.map(v => v.name))}.`, gifts.length > 0 && !T.flag && [' While they stay: ', h('b', null, gifts.join('; ')), '.']),
    h('div', { class: `t-cards${T.flag && T.asks.length + here.length > 2 ? ' three' : ''}` }, rows));
}
const lines = (a, extra) => [h('span', { class: 't-wish' }, extra), h('span', null, a.gift === 'rep' ? 'She brings: ' : 'While she is here: ', h('b', null, a.gift === 'rep' ? `a good word, reputation +${D.GUESTS.rep}` : lower(a.giftText)))];
function ask(ui, T, a) {
  const { sim } = ui, S = ui.todayState, open = S.open === a.id && a.berths.length > 0, none = !a.berths.length, fits = a.berths.some(b => b.likes), why = none ? `No ${SIZE[a.size]} berth is free.` : sim.whyNotWelcome(a.id, a.berths[0].id);
  const wish = a.door ? 'From Vivian\u2019s harbor. She does not count for today.' : a.wish ? ['Would like: ', h('b', null, lower(a.wishText)), fits ? [' ', heart(), ` pays ${usd(a.happyFee)}`] : none ? '' : a.wish === 'alone' ? ' (no such dock now)' : !sim.level(a.wish) ? ' (none yet)' : ' (no free berth there)'] : 'No special wish';
  const docks = [...new Set(a.berths.map(b => b.dock))].map(d => { const all = a.berths.filter(b => b.dock === d); return { d, n: all.length, id: (all.find(b => b.likes) || all[0]).id, likes: all.some(b => b.likes), by: sim.frontOf(d).map(t => lower(D.BUILDINGS[t].label)) }; }).sort((x, y) => y.likes - x.likes);
  return [ui.btn([pic(a.type), h('span', { class: 't-top' }, h('b', null, `${TYPE(a.type)} ${a.name}`), h('small', null, many(a.nights, 'night'))), h('b', { class: 't-fee' }, usd(a.fee)), h('span', { class: 't-more' }, lines(a, none ? why : wish))],
    () => { S.open = open ? null : a.id; ui.held = null; ui.drawDialog(); ui.$dialog.querySelector('.t-berths > div')?.scrollIntoView({ block: 'nearest' }); }, { key: `a${a.id}`, cls: `t-guest${none ? ' none' : ''}`, why, expanded: open }),
  open && h('div', { class: 't-berths', key: `b${a.id}`, role: 'group', 'aria-label': `Berths for ${a.name}` }, h('div', null, h('p', null, h('b', null, 'Where shall she lie? '), `She keeps the berth for ${many(a.nights, 'night')}${a.berths.length === 1 ? `, and it is your last free ${SIZE[a.size]} one` : ''}.`), docks.map(k => ui.btn([h('span', null, h('b', null, D.DOCKS[k.d].label), h('small', null, k.by.length ? `In front of the ${k.by.join(' and ')}` : 'Nothing in front', k.n > 1 && `, ${k.n} free`)), h('b', { class: k.likes ? 't-happy' : '' }, k.likes && heart(), 'pays ', usd(k.likes ? a.happyFee : a.fee))],
    () => { if (sim.welcome(a.id, k.id)) { S.open = null; ui.app.play('success'); ui.held = null; ui.drawDialog(); ui.$dialog.querySelector(`[data-guest="${a.id}"]`)?.focus({ preventScroll: true }); } }, { key: k.d, cls: k.likes ? 'likes' : '', label: `${D.DOCKS[k.d].label}, ${k.likes ? 'she is happy there, ' : ''}${usd(k.likes ? a.happyFee : a.fee)}` }))))];
}
function welcomed(sim, v, a) {
  const dock = D.DOCKS[v.berth.split('.')[0]].label;
  return h('div', { class: 't-guest done', key: `v${v.id}`, tabindex: '-1', 'data-guest': a?.id }, pic(v.type), h('span', { class: 't-top' }, h('b', null, `${TYPE(v.type)} ${v.name}`), h('small', null, many(Math.round(v.stay / DAY), 'night'))), h('b', { class: 't-fee' }, v.happy && heart(), usd(v.fee)),
    h('span', { class: 't-more' }, h('span', { class: 'ok' }, icon('good'), `Welcome! ${dock}`), a && lines(a, '')[1]));
}

/* ---------- Vivian ---------- */
const SAYS = [F => `${F.place}, noon ${F.when}. I bring ${many(F.n, 'boat')}. What do you bring, darling?`, F => `I have always liked ${F.place}. I take it ${F.when} at noon. Do wave.`, F => `${F.when === 'today' ? 'Today' : 'Tomorrow'} at noon ${F.place} is mine, darling. Unless you are quicker.`];
// Other things she may be after: what she says, what you keep, what you lose, and how the answer reads when it is given.
const WANTS = {
  fish: F => `Everybody loves cheap fish, darling. ${F.when === 'today' ? 'Today' : 'Tomorrow'} at noon I start selling mine, off ${F.place}.`,
  guest: F => `${F.name} deserves a better harbor. Mine. I fetch her ${F.when} at noon.`,
  job: F => `I know your client. We have lunch ${F.when} at noon. He will find your price a little high.`,
};
const KEEP = { place: F => `You keep ${F.place}${F.trips ? `, worth ${usd(F.worth)}` : ''}.`, fish: F => `Your fish keeps its price, worth ${usd(F.worth)}.`, guest: F => `${F.name} stays, worth ${usd(F.worth)}.`, job: F => `"${F.name}" pays in full, worth ${usd(F.worth)}.` };
const LOSE = { place: F => `No good trips at ${F.place} for ${F.days} days.`, fish: F => `Your fish brings ${pct(1 - D.RIVAL.fish)} less for ${F.days} days, about ${usd(F.worth)}.`, guest: F => `${F.name} leaves, and you pay back ${usd(F.worth)}.`, job: F => `"${F.name}" pays only half, ${usd(F.worth)} less.` };
const WON = { place: () => `She gets weaker, and these trips pay ${pct(D.RIVAL.proud)} more for good.`, guest: () => `She gets weaker, and your reputation rises by ${1 + D.RIVAL.name}.`, job: () => `She gets weaker, and the client pays ${pct(D.RIVAL.thanks)} more.` }; WON.fish = WON.place;
const LEFT = { place: F => `You let her have ${F.place}, ${F.when} at noon.`, fish: F => `You let her sell cheap fish from ${F.when} at noon.`, guest: F => `You let ${F.name} go, ${F.when} at noon.`, job: F => `You let her talk to your client, ${F.when} at noon.` };
// The same in a few words; the whole of it is behind "Details".
const COSTS = { place: F => `No good trips at ${F.place} for ${F.days} days`, fish: F => `Fish brings ${pct(1 - D.RIVAL.fish)} less for ${F.days} days, about ${usd(F.worth)}`, guest: F => `${F.name} leaves, ${usd(F.worth)}`, job: F => `The job pays ${usd(F.worth)} less` };
const SAVES = { place: F => F.trips ? `${F.place}, worth ${usd(F.worth)}` : F.place, fish: F => `The price of your fish, ${usd(F.worth)}`, guest: F => `${F.name}, ${usd(F.worth)}`, job: F => `The whole reward, ${usd(F.worth)}` };
const DEAL = D.RIVAL.deal, WORTH = ['motorboat', 'fishing', 'tug', 'yacht', 'ferry', 'cargo'];
function vivian(ui, T) {
  const { sim } = ui, S = ui.todayState, F = { ...T.flag, when: dayOf(T.flag.at) > T.day ? 'tomorrow' : 'today' }, G = F.door, said = T.words.find(w => w.face === 'vivian')?.text || (WANTS[F.kind] || SAYS[Math.floor(F.at / DAY) % SAYS.length])(F);
  const boats = sim.s.boats.map(b => ({ b, on: F.boats.includes(b.id), why: sim.whyNotGuard(b.id, !F.boats.includes(b.id)) })).sort((x, y) => WORTH.indexOf(x.b.type) - WORTH.indexOf(y.b.type)), can = boats.filter(x => x.on || !x.why || F.have >= F.n), rest = boats.filter(x => !can.includes(x)), list = [...can, ...rest], show = S.all || list.length < 7 ? list : list.slice(0, 5);
  for (const x of list.slice(show.length)) if (x.on) show.push(x);
  const full = F.have >= F.n, sent = full ? F.boats.length : F.n, goal = sim.goal()?.items.find(g => g.key === 'turned' && !g.done), room = sim.freeBerths(G.size).length, plus = t => h('p', { class: 'ok' }, h('b', null, '+'), h('span', null, t)), minus = t => h('p', { class: 'warn' }, h('b', null, '\u2212'), h('span', null, t));
  const back = Math.min(100, Math.round(F.strength + DEAL.strength + (DEAL.days + 1) * D.DIFFICULTY[sim.s.difficulty].rival));
  const open = S.guard || F.have > 0, count = goal && h('small', { class: 't-goal' }, icon('star'), `Counts for your goal, ${goal.have} of ${goal.need}`);
  // An answer is given: one line is enough, until the player wants to change it.
  const done = full || F.let, names = sim.s.boats.filter(b => F.boats.includes(b.id)).map(b => b.name), noon = `${F.when} at noon`;
  if (done && !S.viv) return h('section', { class: 't-viv t-told', key: 'viv' }, h('div', { class: 'named' }, portrait('vivian'),
    h('p', null, h('b', null, 'Vivian Black: '), h('span', null, F.deal ? `You made a deal. She keeps away for ${DEAL.days} days.` : F.let ? LEFT[F.kind](F) : `You stand guard at ${F.place} with ${names.length > 3 ? many(names.length, 'boat') : listed(names)}, ${noon}.`)),
    ui.btn('Change', () => { S.viv = true; ui.held = null; ui.drawDialog(); ui.$dialog.querySelector('.t-viv button')?.focus({ preventScroll: true }); }, { key: 'change', cls: 'small', label: 'Change your answer to Vivian' })));
  return h('section', { class: 't-viv', key: 'viv' },
    h('div', { class: 'named' }, portrait('vivian'), h('p', null, h('b', null, 'Vivian Black: '), h('q', null, said), S.more && F.kind === 'job' && h('small', { class: 't-str' }, 'If you finish the job before she comes, she stays at home. That counts as kept away.'), S.more && h('small', { class: 't-str' }, `Her strength is ${F.strength} of 100. ${RIVAL_LEVELS[F.level]}`)), ui.btn(S.more ? 'Less' : 'Details', () => { S.more = !S.more; }, { key: 'more', cls: 'small', expanded: !!S.more }), done && ui.btn('Keep this answer', () => { S.viv = false; }, { key: 'keep', cls: 'small' })),
    h('div', { class: 't-answers' },
      h('div', { class: `t-answer${full ? ' chosen' : ''}`, key: 'guard' }, h('h3', null, full && icon('good'), `Stand guard with ${many(F.n, 'boat')}`, count),
        plus(S.more ? [KEEP[F.kind](F), ' ', WON[F.kind](F)] : SAVES[F.kind](F)), minus(!S.more ? `${many(sent, 'boat')} busy tomorrow, about ${usd(F.cost)}`.replace('tomorrow', F.when) : `${sent === 1 ? 'One boat earns' : `${sent} boats earn`} nothing ${F.when === 'today' ? 'this' : 'tomorrow'} morning: about ${usd(F.cost)}.`),
        ui.btn(open ? `${F.have} of ${F.n} chosen` : 'Choose boats', () => { S.guard = !S.guard; }, { key: 'pick', expanded: !!open })),
      h('div', { class: `t-answer${F.let && !F.deal ? ' chosen' : ''}`, key: 'let' }, h('h3', null, F.let && !F.deal && icon('good'), F.kind === 'place' ? 'Let her have it' : 'Let her come'),
        plus(!S.more ? `Her guest comes and pays ${usd(G.fee)}${room ? '' : ', but no berth is free now'}` : `Her guest ${G.name}, a ${lower(TYPE(G.type))}, comes ${F.when === 'today' ? 'tomorrow' : 'the day after'} and pays ${usd(G.fee)}.${room ? '' : ` No ${SIZE[G.size]} berth is free for her now.`}`), minus(S.more ? [LOSE[F.kind](F), ' She gets a little stronger.'] : COSTS[F.kind](F)),
        ui.btn(F.let && !F.deal ? 'Chosen' : F.kind === 'place' ? 'Let her have it' : 'Let her come', () => { S.guard = S.viv = false; sim.letGo(); }, { key: 'letgo', pressed: F.let && !F.deal, why: sim.whyNotLetGo() })),
      h('div', { class: `t-answer${F.deal ? ' chosen' : ''}`, key: 'deal' }, h('h3', null, F.deal && icon('good'), 'Make a deal', goal && h('small', { class: 't-goal' }, icon('star'), 'Counts half for your goal')),
        plus(S.more ? [KEEP[F.kind](F), ` No guards, and she keeps away for ${DEAL.days} days.`] : `${SAVES[F.kind](F)}. ${DEAL.days} quiet days`),
        F.level === 'strong' && !F.deal ? minus(sim.whyNotDeal()) : !S.more ? minus(`You pay ${usd(F.price)}, and she gets stronger`) : minus(`You pay her ${usd(F.price)}, and the next deal costs more. She comes back stronger, with about ${back} of 100.${back > D.RIVAL.strong ? ' That means one boat more, and one guest less for you every morning.' : ''}`),
        ui.btn(F.deal ? 'Chosen' : 'Make a deal', () => { S.guard = S.viv = false; sim.deal(); }, { key: 'deal', pressed: F.deal, why: sim.whyNotDeal() })),
      open && h('div', { class: 't-crew', key: 'crew' }, h('p', null, full ? sent === 1 ? 'She sails there and comes home by herself.' : 'They sail there and come home by themselves.' : `Tick ${many(F.n, 'boat')}. With fewer Vivian stays, and they come home with nothing.`),
        h('div', { class: 't-boats', role: 'group', 'aria-label': `Boats on guard, ${F.have} of ${F.n}` }, show.map(({ b, on, why }) => ui.btn([h('i', { class: 't-tick' }, on && icon('good')), h('span', null, b.name, h('small', null, b.type === 'tug' ? `counts for ${D.RIVAL.tug}` : lower(TYPE(b.type))))], () => { S.viv = false; sim.guard(b.id, !on); }, { key: b.id, pressed: on, why, cls: 't-boat' })),
          list.length > show.length && ui.btn(`${list.length - show.length} more`, () => { S.all = true; }, { key: 'all', cls: 'quiet small' })))));
}

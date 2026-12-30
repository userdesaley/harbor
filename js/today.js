// The page of the morning: yesterday, the weather, the sea, guests and Vivian. Drawn from sim.today(); what is open on it lives in ui.todayState.
import * as D from './data.js';
import { WEATHER, giftText, RIVAL_LEVELS } from './content.js';
import { usd } from './sim.js';
import { h, icon, portrait, many, listed, at, pct, dayOf, lower, TYPE, SIZE } from './dom.js';

const DAY = 1440, HOUR = 60, MORNING = 6 * HOUR, EVENING = 20 * HOUR;
const SOON = { trail: 'eye', job: 'contracts', storm: 'storm', built: 'build', busy: 'star', goal: 'good' };
const pic = d => h('i', { class: `t-pic t-${d}` });
const heart = () => h('i', { class: 't-heart' }, '\u2665');
const swap = (text, on, label, fn, why = '') => h('label', { class: `t-switch${why ? ' off' : ''}`, title: why || label }, text && h('span', null, text),
  h('input', { type: 'checkbox', role: 'switch', checked: on, disabled: !!why, 'aria-label': label, onchange: fn }));


export function todayBox(ui) {
  const { sim } = ui, T = sim.today(), big = sim.s.tier > 1;
  const early = sim.s.now % DAY < MORNING + HOUR; if (ui.todayState?.day !== T.day) { ui.todayState = { day: T.day, open: null, asks: [], all: false, past: outcomes(sim, T) }; }
  const left = [], idle = sim.s.boats.filter(b => sim.status(b.id).key === 'idle'), K = sim.s.contracts, jobs = K.active.length < sim.contractSlots() ? K.offers.length : 0;
  const go = (text, fn) => h('button', { type: 'button', class: 'link', key: text, onclick: () => { ui.closeDialog(); fn(); } }, text);
  if (big && !T.tomas && T.picks > 0 && T.asks.some(a => !a.door && a.berths.length)) left.push(`You can still welcome ${many(T.picks, 'guest')}.`);
  if (T.asks.some(a => a.door && a.berths.length)) left.push('Vivian\u2019s guest waits for a berth.');
  if (idle.length) left.push(go(idle.length === 1 ? `${idle[0].name} has no orders.` : `${idle.length} boats have no orders.`, () => ui.showIdle()));
  if (jobs) left.push(go(K.offers[0].aim && jobs > 1 ? `${jobs} clients ask, choose one.` : `${many(jobs, 'contract')} on offer.`, () => ui.openDrawer('contracts')));
  const W = sim.s.wish; if (W && !W.pick && W.list.length) left.push(go('The town has wishes, choose one.', () => ui.openDrawer('town')));
  // On a phone more than two reminders would take a quarter of the screen: they stand at the end of the page, and the line above the button leads there.
  const soon = !sim.learning() && (sim.s.now % DAY >= EVENING || sim.s.now % DAY < MORNING) ? sim.tomorrow().slice(0, 4) : [];
  const lots = ui.small && left.length > 2, show = () => ui.$dialog.querySelector('.t-left')?.scrollIntoView({ block: 'end', behavior: ui.app.settings.reduce ? 'auto' : 'smooth' });
  return [
    h('header', { class: 't-head', key: 'head' }, h('h1', null, `Day ${T.day}`), h('div', { class: 't-past' }, yesterday(T.yesterday, ui.todayState.past)), aim(ui)),
    h('div', { class: `t-body${big ? '' : ' one'}`, key: 'body' }, soon.length > 0 && h('section', { class: 't-soon', key: 'soon' }, h('header', null, h('h2', null, 'Tomorrow')), h('ul', { class: 't-news' }, soon.map(x => h('li', { key: x.key }, x.key === 'flag' ? pic('flag') : icon(SOON[x.key] || x.key), x.text)))), sky(sim, T), !big && spoken(ui, T),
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
function outcomes(sim, T) {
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
  return out;
}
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
  const out = [S && `Storm ${span(S)}: ${light ? 'passenger boats stay in port. The harbor light brings the others home safely.' : `passenger boats and boats on Repeat wait in port. Fishing boats may work: fish pays ${pct(D.STORM.fish)}, but one boat in three comes home damaged.`}`,
    R && `Rough sea ${span(R)}: ${rough.length ? listed(rough) : 'your trips pay as always'}.`, F && `Fog ${span(F)}: every trip takes longer.`].filter(Boolean);
  return out.length ? out.join(' ') : 'Calm all day: far trips pay in full, and nothing holds your boats back.';
}

/* ---------- the sea ---------- */
// From stage 2 on the places are folded: only what is special today is said.
function seaLine(ui, T, jobs, due) {
  const { sim } = ui, open = T.sea.filter(r => !r.black), out = T.sea.filter(r => r.black).map(r => r.place), V = T.flag;
  const trail = T.sea.find(r => sim.trailOn(r.route)), news = [trail && [icon('eye'), `${trail.place}: ${lower(sim.trailOn(trail.route).title)}`], out.length > 0 && [pic('flag'), `Vivian is at ${listed([...new Set(out)])}: half pay.`], V && V.kind === 'place' && !V.deal && V.have < V.n && [pic('flag'), `Vivian comes to ${V.place} ${dayOf(V.at) > T.day ? 'tomorrow' : 'today'} at noon.`],
    ...open.filter(r => r.busy).map(r => [icon('star'), `${r.place}: ${r.busy.text}`]), ...jobs.filter(j => j.route).map(j => [icon('contracts'), `${j.title}: ${Math.ceil(j.need - j.have)} to go, due ${due(j)}.`])].filter(Boolean);
  return h('div', { class: 't-fold', key: 'fold' }, news.length ? h('ul', { class: 't-news' }, news.map((n, i) => h('li', { key: `n${i}` }, n))) : h('small', null, 'Nothing special out there today.'));
}
function sea(ui, T) {
  const { sim } = ui, S = ui.todayState, jobs = T.jobs.map(j => ({ ...j, route: sim.s.contracts.active.find(c => c.id === j.id)?.route })), due = j => `${dayOf(j.due) > T.day ? 'tomorrow' : 'today'} at ${at(j.due)}`;
  const folds = sim.s.tier > 1, open = !folds || ui.seaOpen;
  return h('section', { class: `t-sea${T.flag || T.sea.length > 6 ? ' tight' : ''}${open ? '' : ' folded'}`, key: 'sea' },
    h('header', null, h('h2', null, 'At sea'), h('span', { class: 't-count' }, `${many(T.sea.reduce((n, r) => n + (r.black ? 0 : r.free), 0), 'good trip')}, ${many(sim.s.boats.length, 'boat')}`), folds && open && ui.btn('?', () => { S.help = !S.help; }, { cls: 'quiet t-ask', key: 'ask', label: 'What the dots mean', expanded: !!S.help }),
      folds && ui.btn(open ? 'Fold' : 'All places', () => { ui.seaOpen = !ui.seaOpen; }, { cls: 'small', key: 'places', expanded: open })),
    !open && seaLine(ui, T, jobs, due), open && [h('p', { class: 't-key', key: 'key' }, h('span', null, h('i', { class: 'dot on' }), 'A trip at full pay'), h('span', null, h('i', { class: 'dot' }), 'Grows back')),
    (sim.s.tier < 2 || S.help) && h('p', { key: 'dots' }, 'Every trip uses up one yellow dot. When none is left, trips there pay half. The more you leave in a place, the more come back in the morning.'),
    h('ul', { key: 'places' }, T.sea.map(r => place(ui, T, r, jobs.find(j => j.route === r.route), due)))],
    jobs.filter(j => !j.route || !T.sea.some(r => r.route === j.route)).map(j => h('p', { class: 't-job', key: j.id }, icon('contracts'), `${j.title}: ${Math.ceil(j.need - j.have)} to go, due ${due(j)}.`)));
}
function place(ui, T, r, job, due) {
  const { sim } = ui, V = T.flag?.route === r.route ? T.flag : null, noon = V && (dayOf(V.at) > T.day ? 'tomorrow' : 'today'), tight = T.flag || T.sea.length > 6, stays = V && !V.deal && V.have < V.n;
  const dots = Math.min(r.free, 12);
  const low = stays ? [pic('flag'), tight ? `Vivian, ${noon} noon` : `Vivian comes ${noon} at noon${noon === 'today' ? '. What you leave is hers' : ''}`] : '';
  return h('li', { key: r.route, class: r.black ? 'black' : '' }, h('span', { class: 't-name' }, h('b', null, r.place), h('small', { class: T.sea.some(o => o !== r && o.place === r.place) ? 'twin' : '' }, sim.sea(r.route).label)),
    r.black ? h('span', { class: 't-mid' }, h('span', { class: 't-line' }, pic('flag'), h('b', null, 'Vivian is here')), h('small', null, `Half pay until day ${dayOf(r.black)}`))
      : h('span', { class: 't-mid' }, h('span', { class: 't-line', role: 'img', 'aria-label': many(r.free, 'good trip') }, Array.from({ length: Math.min(12, Math.max(r.max, dots)) }, (_, i) => h('i', { class: i >= dots ? 'dot' : 'dot on' })), !r.free && h('small', null, 'none left')),
        h('small', { class: low ? 't-low' : '' }, sim.resting(r.route) && h('b', null, 'Rests for Tomas '), sim.trailOn(r.route) && h('b', { class: 'busy' }, sim.trailOn(r.route).title), r.busy && h('b', { class: 'busy' }, tight ? r.busy.short : r.busy.text), low || (r.full ? 'Full' : `+${r.tomorrow} tomorrow${r.gifts ? ', thanks to a guest' : ''}`))),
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
const docksOf = (sim, a) => [...new Set(a.berths.map(b => b.dock))].map(d => { const all = a.berths.filter(b => b.dock === d); return { d, n: all.length, id: (all.find(b => b.likes) || all[0]).id, likes: all.some(b => b.likes), by: sim.frontOf(d).map(t => lower(D.BUILDINGS[t].label)) }; }).sort((x, y) => y.likes - x.likes);
const wishOf = (sim, a) => a.door ? '' : a.wish ? ['Would like: ', h('b', null, lower(a.wishText)), a.berths.some(b => b.likes) ? [' ', heart(), ` pays ${usd(a.happyFee)}`] : !a.berths.length ? '' : a.wish === 'alone' ? ' (no such dock now)' : !sim.level(a.wish) ? ' (none yet)' : ' (no free berth there)'] : 'No special wish';
const dockBtn = (ui, a, k, why, fn) => ui.btn([h('span', null, h('b', null, D.DOCKS[k.d].label), h('small', null, k.by.length ? `In front of the ${k.by.join(' and ')}` : 'Nothing in front', k.n > 1 && `, ${k.n} free`)), h('b', { class: k.likes ? 't-happy' : '' }, k.likes && heart(), 'pays ', usd(k.likes ? a.happyFee : a.fee))], fn, { key: k.d, why, cls: k.likes ? 'likes' : '', label: `${D.DOCKS[k.d].label}, ${k.likes ? 'she is happy there, ' : ''}${usd(k.likes ? a.happyFee : a.fee)}` });
function ask(ui, T, a) {
  const { sim } = ui, S = ui.todayState, open = S.open === a.id && a.berths.length > 0, none = !a.berths.length, why = none ? `No ${SIZE[a.size]} berth is free.` : sim.whyNotWelcome(a.id, a.berths[0].id);
  const wish = a.door ? 'From Vivian\u2019s harbor. She does not count for today.' : wishOf(sim, a);
  const docks = docksOf(sim, a);
  return [ui.btn([pic(a.type), h('span', { class: 't-top' }, h('b', null, `${TYPE(a.type)} ${a.name}`), h('small', null, many(a.nights, 'night'))), h('b', { class: 't-fee' }, usd(a.fee)), h('span', { class: 't-more' }, lines(a, none ? why : wish))],
    () => { S.open = open ? null : a.id; ui.held = null; ui.drawDialog(); ui.$dialog.querySelector('.t-berths > div')?.scrollIntoView({ block: 'nearest' }); }, { key: `a${a.id}`, cls: `t-guest${none ? ' none' : ''}`, why, expanded: open }),
  open && h('div', { class: 't-berths', key: `b${a.id}`, role: 'group', 'aria-label': `Berths for ${a.name}` }, h('div', null, h('p', null, h('b', null, 'Where shall she lie? '), `She keeps the berth for ${many(a.nights, 'night')}${a.berths.length === 1 ? `, and it is your last free ${SIZE[a.size]} one` : ''}.`), docks.map(k => dockBtn(ui, a, k, '', () => { if (sim.welcome(a.id, k.id)) { S.open = null; ui.app.play('success'); ui.held = null; ui.drawDialog(); ui.$dialog.querySelector(`[data-guest="${a.id}"]`)?.focus({ preventScroll: true }); } }))))];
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
const LOSE = { place: F => `No good trips at ${F.place} for ${F.days} days.`, fish: F => `Your fish brings ${pct(1 - D.RIVAL.fish)} less for ${F.days} days, about ${usd(F.worth)}.`, guest: F => `${F.name} leaves, and you pay back ${usd(F.worth)}.`, job: F => `"${F.name}" pays only half, ${usd(F.worth)} less.` };
const DEAL = D.RIVAL.deal, WORTH = ['motorboat', 'fishing', 'tug', 'yacht', 'ferry', 'cargo'];
// One line on the page. What to do about her is decided where she lies.
function vivian(ui, T) {
  const F = T.flag, when = dayOf(F.at) > T.day ? 'tomorrow' : 'today';
  return h('section', { class: 't-viv', key: 'viv' }, h('div', { class: 'named' }, portrait('vivian'), h('p', null, h('b', null, 'Vivian Black: '), h('span', null, F.deal ? `You made a deal. She keeps away for ${DEAL.days} days.` : F.have >= F.n ? `Your boats meet her at ${F.place}, ${when} at noon.` : `She comes ${when} at noon. ${F.kind === 'place' ? `She wants ${F.place}.` : F.wants}`)),
    ui.btn('Look at her', () => { ui.closeDialog(); ui.showRival(); }, { key: 'look', cls: 'small' })));
}

/* ---------- panels of the vessels outside the harbor ---------- */
export function askPanel(ui, id) {
  const { sim } = ui, T = sim.today(), a = T.asks.find(x => x.id === id); if (!a) return [ui.head('She has sailed on.', () => ui.close())]; const none = !a.berths.length, docks = docksOf(sim, a);
  return [ui.head(a.name, () => ui.close()), h('p', { class: 'sub', key: 'sub' }, `${TYPE(a.type)}, stays ${many(a.nights, 'night')}`), h('p', { class: 'pay', key: 'fee' }, 'She pays ', h('b', null, usd(a.fee)), '.'), h('div', { class: 't-more', key: 'more' }, lines(a, wishOf(sim, a))),
    none ? h('p', { class: 'why', key: 'none' }, `No ${SIZE[a.size]} berth is free.`) : [h('h3', { key: 'h' }, 'Where shall she lie?'), h('div', { class: 't-docks', key: 'docks' }, docks.map(k => { const why = sim.whyNotWelcome(a.id, k.id); return dockBtn(ui, a, k, why, () => { if (!sim.welcome(a.id, k.id)) return; ui.app.play('success'); ui.toast(`${a.name} comes in.`); ui.welcomed(sim.s.visitors.find(v => v.name === a.name && v.berth === k.id)); }); }))],
    h('p', { class: 'fine', key: 'fine' }, a.door ? 'From Vivian\u2019s harbor. She does not count for today.' : `You may welcome ${many(T.picks, 'guest')} today. The others sail on.`)];
}
export function rivalPanel(ui) {
  const { sim } = ui, s = sim.s, f = sim.flag(), S = ui.rivalState ??= {}, head = ui.head('Vivian Black', () => ui.close());
  if (!f || f.deal) { const sits = Object.entries(s.black).find(([, u]) => u > s.now); return [head, h('div', { class: 'named', key: 'n' }, portrait('vivian'), h('p', null, f?.deal ? `You made a deal. She keeps away for ${DEAL.days} days.` : sits ? `She sits at ${sim.sea(sits[0]).place} until day ${dayOf(sits[1])}. Trips there pay half.` : 'She is on her way home.'))]; }
  const F = { ...f, when: dayOf(f.at) > sim.day() ? 'tomorrow' : 'today' }, G = F.door, full = F.have >= F.n, said = (WANTS[F.kind] || SAYS[Math.floor(F.at / DAY) % SAYS.length])(F);
  const list = s.boats.map(b => ({ b, on: F.boats.includes(b.id) })).map(x => ({ ...x, why: x.on ? '' : sim.whyNotGuard(x.b.id) })).filter(x => x.on || !x.why).sort((x, y) => y.on - x.on || WORTH.indexOf(x.b.type) - WORTH.indexOf(y.b.type)), show = S.all ? list : list.slice(0, 5), deal = sim.whyNotDeal();
  return [head, h('div', { class: 'named', key: 'said' }, portrait('vivian'), h('p', null, h('q', null, said))),
    h('p', { key: 'what' }, F.kind === 'place' ? h('b', null, `${F.place}, noon ${F.when}. `) : h('b', null, `Noon ${F.when}. `), LOSE[F.kind](F)),
    F.kind === 'job' && h('p', { key: 'job', class: 'fine' }, 'If you finish the job before she comes, she stays at home. That counts as kept away.'),
    h('h3', { key: 'h1' }, `Meet her at ${F.place}: ${Math.min(F.have, F.n)} of ${many(F.n, 'boat')}`), full && h('p', { class: 'ok', key: 'full' }, icon('good'), 'Enough boats. She will turn back.'),
    h('div', { class: 't-boats', key: 'boats', role: 'group', 'aria-label': `Boats on guard, ${F.have} of ${F.n}` }, show.map(({ b, on }) => ui.btn([h('i', { class: 't-tick' }, on && icon('good')), h('span', null, b.name, h('small', null, b.type === 'tug' ? `counts for ${D.RIVAL.tug}` : lower(TYPE(b.type))))], () => { if (sim.guard(b.id, !on)) ui.app.play('click'); }, { key: b.id, pressed: on, why: !on && full ? 'Enough boats stand guard.' : '', cls: 't-boat' })), list.length > show.length && ui.btn(`${list.length - show.length} more`, () => { S.all = true; }, { key: 'all', cls: 'quiet small' })),
    !list.length && h('p', { key: 'nobody' }, 'No boat of yours can be there in time.'), h('p', { class: 'fine', key: 'guard' }, 'They leave in time and come home by themselves. They earn nothing that morning.'),
    h('h3', { key: 'h2' }, 'Or call her'), ui.btn(`Offer her a deal, ${usd(F.price)}`, () => { if (sim.deal()) ui.app.play('radio'); }, { key: 'deal', cls: 'wide', why: deal }), ui.why(deal, 'dealwhy'), h('p', { class: 'fine', key: 'dealt' }, `Then she keeps away for ${DEAL.days} days, but she grows stronger.`),
    h('h3', { key: 'h3' }, 'Or do nothing'), h('p', { key: 'nothing' }, `She gets what she wants, and one of her guests comes to you and pays ${usd(G.fee)}.`), h('p', { class: 'fine', key: 'str' }, `Her strength is ${F.strength} of 100. ${RIVAL_LEVELS[F.level]}`)];
}

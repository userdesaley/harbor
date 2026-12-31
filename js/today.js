// The page of the day, only to read, the tab of the guests among the requests, and the panels of the vessels outside. Drawn from sim.today().
import * as D from './data.js';
import { WEATHER, giftText, RIVAL_LEVELS } from './content.js';
import { usd } from './sim.js';
import { h, icon, portrait, many, listed, at, hm, pct, dayOf, lower, TYPE, SIZE } from './dom.js';

const DAY = 1440, HOUR = 60, MORNING = 6 * HOUR, EVENING = 20 * HOUR;
const SOON = { lead: 'locals', job: 'contracts', storm: 'storm', built: 'build', busy: 'star', goal: 'good' };
const pic = d => h('i', { class: `t-pic t-${d}` });
const heart = () => h('i', { class: 't-heart' }, '\u2665');
const swap = (text, on, label, fn, why = '') => h('label', { class: `t-switch${why ? ' off' : ''}`, title: why || label }, text && h('span', null, text),
  h('input', { type: 'checkbox', role: 'switch', checked: on, disabled: !!why, 'aria-label': label, onchange: fn }));


// Only to read: what yesterday was, and what this day has. What is to be decided lies in the harbor and under Contracts.
export function todayBox(ui) {
  const { sim } = ui, T = sim.today(), early = sim.s.now % DAY < MORNING + HOUR; if (ui.todayState?.day !== T.day) ui.todayState = { day: T.day, past: outcomes(sim, T) };
  const soon = !sim.learning() && (sim.s.now % DAY >= EVENING || sim.s.now % DAY < MORNING) ? sim.tomorrow().slice(0, 4) : [];
  return [
    h('header', { class: 't-head', key: 'head' }, h('h1', null, `Day ${T.day}`)),
    h('div', { class: 't-body one', key: 'body' }, yesterday(T.yesterday, ui.todayState.past), h('section', { class: 't-now', key: 'now' }, h('header', null, h('h2', null, 'Today')), sky(sim, T), list(now(ui, T))),
      soon.length > 0 && h('section', { class: 't-soon', key: 'soon' }, h('header', null, h('h2', null, 'Tomorrow')), list(soon.map(x => [x.key === 'flag' ? pic('flag') : icon(SOON[x.key] || x.key), x.text])))),
    h('footer', { class: 't-foot', key: 'foot' }, ui.btn(early ? 'Start the day' : 'Go on', () => ui.endToday(early), { cls: 'main', key: 'go' })),
  ];
}
const list = rows => h('ul', { class: 't-news' }, rows.map((r, i) => h('li', { key: `n${i}` }, r[0], h('span', null, r.slice(1)))));
// What this day has, the dearest first.
function now(ui, T) {
  const { sim } = ui, s = sim.s, V = T.flag, out = [], add = (...r) => out.push(r), due = t => dayOf(t) > T.day ? 'tomorrow' : 'today', black = [...new Set(T.sea.filter(r => r.black).map(r => r.place))], free = T.sea.reduce((n, r) => n + (r.black ? 0 : r.free), 0);
  if (V) add(pic('flag'), V.deal ? `You made a deal with Vivian. She keeps away for ${DEAL.days} days.` : V.have >= V.n ? `Your boats meet Vivian at ${V.place}, ${due(V.at)} at noon.` : V.kind === 'place' ? `Vivian comes to ${V.place} ${due(V.at)} at noon.` : [`Vivian comes ${due(V.at)} at noon.`, ' ', V.wants]);
  const gale = sim.gale(); if (gale && !gale.over) add(icon('storm'), gale.open ? `The Great Storm comes ${due(gale.at)} at ${at(gale.at)}. ${gale.free ? `You can still save ${many(gale.free, 'more thing')}.` : 'You have chosen what to save.'}` : 'The Great Storm is here.');
  const N = sim.lightsOn() && sim.lights(); if (N) add(icon('star'), N.state === 'before' ? `The Night of Lights is ${due(N.at)} at ${at(N.at)}. You have ${many(N.free, 'free light')}.` : 'The Night of Lights is here.');
  for (const p of s.plots) if (p?.hurt) add(icon('warn'), `${D.BUILDINGS[p.type].label}: broken by the storm. It does not help you until you repair it.`);
  if (black.length) add(pic('flag'), `Vivian is at ${listed(black)}: half pay.`);
  for (const j of T.jobs) add(icon('contracts'), `${j.title}: ${Math.ceil(j.need - j.have)} to go, due ${due(j.due)} at ${at(j.due)}.`);
  if (s.tier > 1) {
    const asks = T.asks.filter(a => !a.door).length, here = s.visitors.filter(v => v.nav.st !== 'out').length;
    add(pic('sailboat'), T.tomas ? 'Tomas welcomes the guests.' : asks ? T.picks > 0 ? `${many(asks, 'guest')} ${asks === 1 ? 'asks' : 'ask'} for a berth, and you may welcome ${T.picks}.` : 'Enough guests for today.' : 'Nobody asks for a berth today.'); if (here) add(icon('good'), `${many(here, 'guest')} ${here === 1 ? 'lies' : 'lie'} in the harbor.`);
  }
  add(icon('fleet'), `${many(free, 'good trip')} at sea for ${many(s.boats.length, 'boat')}.`);
  for (const r of T.sea.filter(r => r.busy && !r.black)) add(icon('star'), `${r.place}: ${r.busy.text}`);
  for (const W of sim.works().slice(0, 2)) add(icon('build'), `${W.label}: ${hm(W.w.left)} of building left`);
  if (s.lead && dayOf(s.lead.due) === T.day) add(icon('locals'), sim.comes());
  const W = s.wish, G = sim.goal(); if (W && W.pick) add(icon('locals'), `Town: ${sim.wishText(W.list.find(o => o.kind === W.pick))}, ${W.done ? 'done' : `${Math.floor(W.have)} so far`}`);
  if (G) add(icon('good'), `Next: ${G.name}`, '. ', `${Math.min(G.need, G.items.filter(i => i.done).length)} of ${G.need} goals done`);
  return out;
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
const IN = { trips: 'Trips', fish: 'Fish', visitors: 'Guests', contracts: 'Contracts', other: 'Other' };
function yesterday(Y, past) {
  if (!Y) return h('section', { class: 't-past', key: 'past' }, h('header', null, h('h2', null, 'Yesterday')), h('p', null, 'The first morning in your harbor.'));
  const marks = [Y.best && { good: true, text: Y.best }, Y.worst && { good: false, text: Y.worst }].filter(m => m && !past.some(o => m.text.includes(o.about))), all = [...past, ...marks].slice(0, 4), line = (k, t, v) => h('div', { key: k }, h('dt', null, t), h('dd', { class: v < 0 ? 'neg' : '' }, usd(v)));
  return h('section', { class: 't-past', key: 'past' }, h('header', null, h('h2', null, 'Yesterday'), h('b', { class: `t-net${Y.net < 0 ? ' neg' : ''}` }, `${Y.net > 0 ? '+' : ''}${usd(Y.net)}`)), Y.top && h('p', { key: 'top', class: 't-top' }, icon('star'), 'Your best day so far!'),
    h('dl', { class: 't-sums' }, Object.entries(IN).filter(([k]) => Math.round(Y.in[k])).map(([k, t]) => line(k, t, Math.round(Y.in[k]))), Y.costs > 0 && line('costs', 'Costs', -Y.costs), Y.invested > 0 && line('new', 'Boats and buildings', -Y.invested)),
    all.length > 0 && list(all.map(m => [icon(m.good === null ? 'info' : m.good ? 'good' : 'warn', m.good === null ? '' : m.good ? 'ok' : 'warn'), m.text])));
}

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
  const out = [S && `Storm ${span(S)}: ${sim.galeOn() ? `passenger boats and boats on Repeat wait in port. Fishing boats may work: fish pays ${pct(D.GALE.fish)}, but one boat in two comes home damaged.` : light ? 'passenger boats stay in port. The harbor light brings the others home safely.' : `passenger boats and boats on Repeat wait in port. Fishing boats may work: fish pays ${pct(D.STORM.fish)}, but one boat in three comes home damaged.`}`,
    R && `Rough sea ${span(R)}: ${rough.length ? listed(rough) : 'your trips pay as always'}.`, F && `Fog ${span(F)}: every trip takes longer.`].filter(Boolean);
  return out.length ? out.join(' ') : 'Calm all day: far trips pay in full, and nothing holds your boats back.';
}

/* ---------- guests ---------- */
// The tab of the requests: Vivian when she is on her way, who asks, and who lies here.
export function guestsTab(ui) {
  const { sim } = ui, T = sim.today(); if (sim.s.tier < 2) return h('p', { key: 'none' }, 'Guests ask for a berth when you run a bigger harbor.');
  if (ui.guestState?.day !== T.day) ui.guestState = { day: T.day, open: null, asks: [] };
  return [T.flag && vivian(ui, T), guests(ui, T)];
}
const redraw = ui => { ui.held = null; ui.render(); };
function guests(ui, T) {
  const { sim } = ui, S = ui.guestState; for (const a of T.asks) if (!S.asks.some(q => q.id === a.id)) S.asks.push(a);
  const morning = Math.floor((sim.s.now - MORNING) / DAY) * DAY + MORNING, all = sim.s.visitors.filter(v => v.nav.st !== 'out'), here = all.filter(v => v.fee > 0 && (v.leaveAt === null || v.leaveAt - v.stay >= morning)), older = all.filter(v => !here.includes(v)), came = [];
  const rows = S.asks.map(a => { const q = T.asks.find(x => x.id === a.id); if (q) return ask(ui, T, q); const v = here.find(x => x.name === a.name && x.type === a.type && !came.includes(x)); if (v) came.push(v); return v && welcomed(sim, v, a); });
  rows.push(here.filter(v => !came.includes(v)).map(v => welcomed(sim, v, null)));
  const any = T.asks.some(a => !a.door), gifts = [...new Set(older.map(v => v.gift).filter(g => g && g !== 'rep'))].map(g => lower(giftText(g)));
  return h('section', { class: 't-guests', key: 'guests' },
    h('header', null, h('span', { class: 't-count' }, !T.asks.length && !here.length ? 'Nobody asks for a berth today.' : T.picks > 0 ? any ? `You may welcome ${T.picks}${here.length ? ' more' : ''} today` : '' : 'Enough guests for today'),
      swap('Let Tomas choose', T.tomas, 'Let Tomas choose the guests. He takes the first on the list, into the first free berth.', e => { sim.setTomas(e.target.checked); S.open = null; ui.app.play('click'); ui.dirty = true; }, sim.whyNotSetTomas())),
    sim.rivalLevel() === 'strong' && h('p', { class: 'warn', key: 'drawn' }, 'Vivian is strong: she takes one of your guests every morning.'),
    T.tomas && h('p', null, 'Every morning Tomas takes the first on the list, into the first free berth. Easy, but guests who get their wish pay more.'),
    T.asks.length > 0 && T.picks > 0 && T.asks.every(a => !a.berths.length) && ui.btn('Build a dock', () => ui.build('docks'), { key: 'dock', cls: 'small' }), h('div', { class: 't-cards' }, rows), older.length > 0 && h('p', { key: 'older' }, `Still here: ${older.length > 3 ? many(older.length, 'guest') : listed(older.map(v => v.name))}.`, gifts.length > 0 && [' While they stay: ', h('b', null, gifts.join('; ')), '.']));
}
const lines = (a, extra) => [h('span', { class: 't-wish' }, extra), h('span', null, a.gift === 'rep' ? 'She brings: ' : 'While she is here: ', h('b', null, a.gift === 'rep' ? `a good word, reputation +${D.GUESTS.rep}` : lower(a.giftText)))];
const docksOf = (sim, a) => [...new Set(a.berths.map(b => b.dock))].map(d => { const all = a.berths.filter(b => b.dock === d); return { d, n: all.length, id: (all.find(b => b.likes) || all[0]).id, likes: all.some(b => b.likes), by: sim.frontOf(d).map(t => lower(D.BUILDINGS[t].label)) }; }).sort((x, y) => y.likes - x.likes);
const wishOf = (sim, a) => a.door ? '' : a.wish ? ['Would like: ', h('b', null, lower(a.wishText)), a.berths.some(b => b.likes) ? [' ', heart(), ` pays ${usd(a.happyFee)}`] : !a.berths.length ? '' : a.wish === 'alone' ? ' (no such dock now)' : !sim.level(a.wish) ? ' (none yet)' : ' (no free berth there)'] : 'No special wish';
const dockBtn = (ui, a, k, why, fn) => ui.btn([h('span', null, h('b', null, D.DOCKS[k.d].label), h('small', null, k.by.length ? `In front of the ${k.by.join(' and ')}` : 'Nothing in front', k.n > 1 && `, ${k.n} free`)), h('b', { class: k.likes ? 't-happy' : '' }, k.likes && heart(), 'pays ', usd(k.likes ? a.happyFee : a.fee))], fn, { key: k.d, why, cls: k.likes ? 'likes' : '', label: `${D.DOCKS[k.d].label}, ${k.likes ? 'she is happy there, ' : ''}${usd(k.likes ? a.happyFee : a.fee)}` });
function ask(ui, T, a) {
  const { sim } = ui, S = ui.guestState, open = S.open === a.id && a.berths.length > 0, none = !a.berths.length, why = none ? `No ${SIZE[a.size]} berth is free.` : sim.whyNotWelcome(a.id, a.berths[0].id);
  const wish = a.door ? 'From Vivian\u2019s harbor. She does not count for today.' : wishOf(sim, a);
  const docks = docksOf(sim, a);
  return [ui.btn([pic(a.type), h('span', { class: 't-top' }, h('b', null, `${TYPE(a.type)} ${a.name}`), h('small', null, many(a.nights, 'night'))), h('b', { class: 't-fee' }, usd(a.fee)), h('span', { class: 't-more' }, lines(a, none ? why : wish))],
    () => { S.open = open ? null : a.id; redraw(ui); ui.$drawer.querySelector('.t-berths > div')?.scrollIntoView({ block: 'nearest' }); }, { key: `a${a.id}`, cls: `t-guest${none ? ' none' : ''}`, why, expanded: open }),
  open && h('div', { class: 't-berths', key: `b${a.id}`, role: 'group', 'aria-label': `Berths for ${a.name}` }, h('div', null, h('p', null, h('b', null, 'Where shall she lie? '), `She keeps the berth for ${many(a.nights, 'night')}${a.berths.length === 1 ? `, and it is your last free ${SIZE[a.size]} one` : ''}.`), docks.map(k => dockBtn(ui, a, k, '', () => { if (sim.welcome(a.id, k.id)) { S.open = null; ui.app.play('success'); redraw(ui); ui.$drawer.querySelector(`[data-guest="${a.id}"]`)?.focus({ preventScroll: true }); } }))))];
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
    ui.btn('Look at her', () => ui.showRival(), { key: 'look', cls: 'small' })));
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

// The pages of the Night of Lights: whom your boats lead home, once before the fog and once at midnight, and the ending. Drawn from sim.lights().
import * as D from './data.js';
import { CAST } from './content.js';
import { usd } from './sim.js';
import { h, icon, portrait, many, at, listed } from './dom.js';

const L = D.LIGHTS, PIC = { cruise: 'locals', fish: 'fleet', vivian: 'star' };
const name = (g, k) => ({ cruise: 'The cruise ships', fish: 'The fishing families', vivian: g.gone ? 'Vivian, in one small boat' : 'Vivian and her boats' })[k];
const short = k => CAST[k].short || CAST[k].name.split(' ')[0];
const gift = (g, k) => k === 'cruise' ? `They pay you ${usd(g.cash)}.` : k === 'fish' ? `They show you their best nets: your fish trips bring ${Math.round(L.fish * 100)}% more, for good.` : g.gone ? `She tells the whole coast about it. Reputation +${L.rep}.` : `She keeps away for ${L.away} days, and is weaker after that.`;
const SAYS = {
  before: 'Three groups of ships come to the opening, and thick fog comes with them. Our boats are the lights. There are not enough for everybody.',
  night: 'Our lamps are out there now. Listen. You can hear the horns.',
  turn: 'The fog has moved. Look again, harbormaster. It is the last time.' };

export function lightsBox(ui) {
  const { sim, app } = ui, g = sim.lights(); if (!g || g.state === 'over') return [ui.btn('Go on', () => ui.closeDialog(), { cls: 'main' })];
  const when = Math.floor(g.at / 1440) > Math.floor(sim.s.now / 1440) ? 'tomorrow' : 'today', moved = g.state === 'turn' && g.more, M = moved && g.groups.find(x => x.key === g.more), click = ok => { if (ok) { app.play('click'); ui.held = null; ui.drawDialog(); } };
  return [
    h('header', { class: 't-head', key: 'head' }, h('h1', null, 'The Night of Lights')),
    h('div', { class: 't-body one g-storm n-lights', key: 'body' },
      h('div', { class: 'named', key: 'who' }, portrait('tomas'), h('p', null, h('b', null, `${CAST.tomas.name}: `), h('span', null, SAYS[g.state]))),
      moved ? h('p', { class: `g-time n-more${M.on ? ' ok' : ''}`, key: 'time' }, icon(M.on ? 'good' : 'warn'), h('span', null, `The fog is thicker now: ${name(g, g.more)}. It takes ${many(g.extra, 'more light')} there.${M.on ? ' You had enough free, and they are on their way.' : ' You did not have enough free, so choose again.'}`))
        : h('p', { class: 'g-time', key: 'time' }, icon('night'), h('span', null, g.state === 'before' ? `The fog comes ${when} at ${at(g.at)}.` : g.state === 'night' ? 'You can choose once more at midnight.' : `The ships come in at ${at(g.to)}.`)),
      h('div', { class: 'n-have', key: 'have' }, h('h2', { 'aria-live': 'polite' }, `You have ${many(g.lights, 'light')}, ${g.free} free`), h('p', { class: 'n-dots', 'aria-hidden': 'true' }, Array.from({ length: Math.min(60, g.lights) }, (_, i) => h('i', { key: i, class: i < g.lights - g.free ? 'on' : '' }))),
        h('p', { class: 'g-rule' }, `${many(g.boats, 'boat')} with a skipper${g.friends.length ? `, and one light each from ${listed(g.friends.map(short))}` : ''}.`)),
      h('div', { class: 'g-list', key: 'list', role: 'group', 'aria-label': 'Whom you lead home' }, g.groups.map(x => { const none = !x.on && x.short > 0, one = g.gone && x.key === 'vivian', plan = g.state === 'before';
        return ui.btn([h('span', { class: 'g-what' }, h('b', null, icon(PIC[x.key]), h('span', null, name(g, x.key))),
          h('b', { class: `g-fate ${x.on ? 'ok' : 'dim'}` }, icon(x.on ? 'good' : 'night'), h('span', null, x.on ? one ? 'You lead her home' : 'You lead them home' : one ? 'She waits outside until the morning' : 'They wait outside until the morning')),
          h('small', null, gift(g, x.key)), !plan && !x.on && x.promised && h('small', { class: 'n-word' }, `You gave your word. Breaking it costs reputation -${L.broken}.`)),
        h('span', { class: 'n-side' }, h('b', { class: 'n-need' }, many(x.need, 'light')), g.open && h('span', { class: `g-act${x.on ? ' on' : none ? ' none' : ''}` }, x.on ? 'Take lights back' : none ? `${x.short} too few` : one ? 'Lead her' : 'Lead them'))],
        () => click(sim.light(x.key)), { key: x.key, cls: 'g-thing', pressed: x.on, why: sim.whyNotLight(x.key), label: `${name(g, x.key)}, ${many(x.need, 'light')}: ${x.on ? 'you lead them home' : 'they wait outside'}` }); })),
      g.state === 'before' && h('p', { class: 'g-rule', key: 'hint' }, `At midnight the fog moves, and one group you lead needs ${many(g.extra, 'more light')}. Free lights go there by themselves. No boat is lost, and nobody comes to harm.`)),
    h('footer', { class: 't-foot', key: 'foot' }, h('p', { key: 'fine' }, g.state === 'before' ? g.groups.some(x => x.on) ? 'You can change this until the fog comes.' : 'If you do not choose, Tomas chooses for you.' : g.state === 'turn' ? `You can change this until ${at(g.to)}.` : 'Your boats do not work until the ships are in.'), ui.btn('Go on', () => { ui.closeDialog(); if (g.state !== 'before') app.seeLights(); }, { cls: 'main', key: 'go' }))];
}

/* ---------- the ending ---------- */
const CAME = { cruise: 'Behind your lamps the cruise ships came in, lit up like birthday cakes.', fish: 'The fishing families came in singing. The children waved to every lamp.', vivian: 'Vivian came in last. She stood at the rail and said nothing for a long time. Then: “Nice lights.”' };
const LATE = { cruise: 'The cruise ships waited outside and came in the morning.', fish: 'The fishing families waited outside and came in the morning, with warm bread.', vivian: 'Vivian waited outside until the morning. “I have seen worse fog,” she said.' };
const GOT = { cruise: r => usd(r.v), fish: () => `Your fish trips bring ${Math.round(L.fish * 100)}% more, for good`, vivian: (r, g) => g.gone ? `Reputation +${L.rep}` : `She keeps away for ${L.away} days` };
export function endingBox(ui) {
  const { sim, app } = ui, s = sim.s, T = s.stats, g = sim.lights(), out = g?.out || [], n = out.filter(r => r.ok).length;
  const rows = [['Days', sim.day()], ['Earned', usd(s.earned)], ['Trips', T.trips], ['Fish landed', `${Math.round(T.lots)} lots`], ['Guests', T.visitors], ['Happy guests', T.happy], ['Contracts', T.contracts], ['Vivian turned back', T.turned], ['Deals with Vivian', T.deals], ['Boats', s.boats.length]];
  return [h('p', { class: 'over' }, 'The Night of Lights'), h('h1', null, 'The Grand Harbor!'),
    h('p', { key: 'sum' }, n === 3 ? 'You led everybody home. Nobody on this coast has ever seen that.' : n ? 'It is two in the morning, and the fog glows from your lamps.' : 'The fog was thick, and everybody waited for the morning. They came all the same.'),
    h('ul', { class: 't-news n-out', key: 'out' }, [...out].sort((a, b) => b.ok - a.ok).map(r => h('li', { key: r.key }, icon(r.ok ? 'good' : 'night', r.ok ? 'ok' : ''), h('span', null, r.ok ? CAME[r.key] : LATE[r.key], r.ok ? h('b', { class: 'ok' }, ` ${GOT[r.key](r, g)}.`) : r.left ? h('b', { class: 'n-word' }, ` You had given your word. Reputation -${L.broken}.`) : null)))),
    g?.friends.length > 0 && h('div', { class: 'n-friends', key: 'friends' }, h('p', null, 'They each held up a lamp for you:'), h('div', null, g.friends.map(k => h('span', { key: k }, portrait(k), h('small', null, short(k)))))),
    h('p', { class: 'n-last', key: 'last' }, 'Tomas: “Forty-one years she lit one lamp. Tonight the whole bay was full of them. She would have pretended not to cry.”'),
    h('p', { key: 'end' }, 'You started with one old motorboat. Now ships from everywhere steer by your lights. Well done, harbormaster!'),
    h('dl', { key: 'dl' }, rows.map(([a, b]) => [h('dt', { key: a }, a), h('dd', { key: `${a}v` }, String(b ?? 0))])),
    h('div', { class: 'row', key: 'row' }, h('button', { class: 'main', 'data-first': true, onclick: () => { ui.closeDialog(); app.seeOpening(); } }, 'Play on'))];
}

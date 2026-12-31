// The two pages of the Great Storm: the evening before, where you choose what your teams protect, and the morning after. Drawn from sim.gale().
import * as D from './data.js';
import { CAST } from './content.js';
import { usd } from './sim.js';
import { h, icon, portrait, many, at, pct, listed } from './dom.js';

const when = (sim, t) => `${Math.floor(t / 1440) > Math.floor(sim.s.now / 1440) ? 'tomorrow' : 'today'} at ${at(t)}`;
const PIC = { boats: 'fleet', guests: '', house: 'build', lamp: 'star' };
const FACT = { fuel: 'Fuel costs more', workshop: 'Repairs are slow and dear', restaurant: 'Guests spend less', warehouse: 'Fish cannot be stored', boatyard: 'New boats cost the full price', beachclub: 'Guests spend less' };
const title = x => ({ boats: 'Your boats at {}', guests: 'The guests at {}', house: '{}', lamp: '{}' })[x.kind].replace('{}', x.name);
// What happens without a team there, and what it costs.
function stake(x) {
  if (x.kind === 'boats') return x.boats.length ? [`${x.boats.length < 3 ? listed(x.boats.map(b => b.name)) : many(x.boats.length, 'boat')}: damaged, and out of work for ${x.hours} hours.`, x.safe > 0 && ` ${many(x.safe, 'strong boat')} there ${x.safe > 1 ? 'are' : 'is'} safe.`] : ['No boat there is in danger now.'];
  if (x.kind === 'guests') return x.guests.length ? [`${x.guests.length < 3 ? listed(x.guests.map(v => v.name)) : many(x.guests.length, 'guest')} ${x.guests.length > 1 ? 'leave' : 'leaves'} early and ${x.guests.length > 1 ? 'want' : 'wants'} money back. Reputation -${x.rep}.`] : ['No guest there is in danger now.'];
  return x.kind === 'house' ? [`It breaks and does not help you until you repair it. ${FACT[x.id]}.`] : [`With a team it stays lit, and a lost boat finds the way in. She pays ${usd(x.gain)}. Reputation +${x.rep}.`];
}
export function galeBox(ui) {
  const g = ui.sim.gale(); return !g ? [ui.btn('Go on', () => ui.closeDialog(), { cls: 'main' })] : g.over ? after(ui, g) : before(ui, g);
}
function before(ui, g) {
  const { sim, app } = ui, wh = sim.whyNotHireTeam(), wf = sim.whyNotGaleFish(), cost = g.things.reduce((n, x) => n + (x.on ? 0 : x.loss || 0), 0), click = ok => { if (ok) { app.play('click'); ui.held = null; ui.drawDialog(); } };
  return [
    h('header', { class: 't-head', key: 'head' }, h('h1', null, 'The Great Storm')),
    h('div', { class: 't-body one g-storm', key: 'body' },
      h('div', { class: 'named', key: 'who' }, portrait('tomas'), h('p', null, h('b', null, `${CAST.tomas.name}: `), h('span', null, g.open ? 'I have seen one like this. Once. We cannot save everything, so tell me what we save.' : 'It is here. Now we hold on.'))),
      h('p', { class: 'g-time', key: 'time' }, icon('storm'), h('span', null, g.open ? `It comes ${when(sim, g.at)}, for one night.` : `It is over at ${sim.at(g.to)}.`)),
      h('h2', { key: 'h', 'aria-live': 'polite' }, !g.open ? 'Your teams are at their places' : g.free ? `Choose what to save: ${g.free} more` : 'Your choice is made'),
      h('p', { class: 'g-rule', key: 'rule' }, 'Each team saves one thing. The storm hits the rest. The teams come to no harm.'),
      h('div', { class: 'g-list', key: 'list', role: 'group', 'aria-label': 'What you save' }, g.things.map(x => { const lamp = x.kind === 'lamp', none = !x.on && !g.free;
        return ui.btn([h('span', { class: 'g-what' }, h('b', null, PIC[x.kind] ? icon(PIC[x.kind]) : h('i', { class: 't-pic t-sailboat' }), h('span', null, title(x))),
          h('b', { class: `g-fate ${x.on ? 'ok' : lamp ? 'dim' : 'bad'}` }, icon(x.on ? 'good' : lamp ? 'night' : 'warn'), h('span', null, x.on ? lamp ? `Stays lit: +${usd(x.gain)}` : 'Safe' : lamp ? 'Goes dark. You lose nothing.' : x.loss ? `The storm hits this: -${usd(x.loss)}` : 'Nothing is in danger here')), (!x.on || lamp) && h('small', null, stake(x))),
        g.open && h('span', { class: `g-act${x.on ? ' on' : none ? ' none' : ''}` }, x.on ? 'Take the team away' : none ? 'No team left' : 'Save this')],
        () => click(sim.protect(x.key)), { key: x.key, cls: 'g-thing', pressed: x.on, why: sim.whyNotProtect(x.key), label: `${title(x)}: ${x.on ? 'you save this' : 'you do not save this'}` }); })),
      g.open && h('div', { class: 'g-more', key: 'more' },
        g.hired || g.light ? h('p', { class: 'ok', key: 'third' }, icon('good'), g.light ? 'Your harbor light brings a third team.' : 'You have hired a third team.') : ui.btn(`Hire a third team, ${usd(g.price)}`, () => click(sim.hireTeam()), { key: 'hire', why: wh }), !g.hired && !g.light && ui.why(wh, 'hirewhy'),
        !wf && h('label', { class: 't-switch g-fish', key: 'fish' }, h('input', { type: 'checkbox', role: 'switch', checked: g.fish, 'aria-label': 'Send the fishing boats out', onchange: e => click(sim.galeFish(e.target.checked)) }), h('span', null, h('b', null, 'Send the fishing boats out'), h('small', null, `A risk: fish pays ${pct(D.GALE.fish)}, but one boat in two comes home damaged.`))))),
    h('footer', { class: 't-foot', key: 'foot' }, g.open && h('p', { key: 'fine' }, g.free ? 'If you do not choose, Tomas chooses for you.' : [cost > 0 && h('b', null, `The storm will cost you about ${usd(cost)}.`), ' You can change this until the storm comes.']), ui.btn('Go on', () => ui.closeDialog(), { cls: 'main', key: 'go' }))];
}
/* ---------- the morning after ---------- */
const THANKS = { boats: 'Not a scratch. Thank you.', guests: 'We slept like children. Thank you.', lamp: 'I saw nothing but your lamp. You saved my life.' };
function line(ui, r) {
  const [kind, id] = r.key.split(':'), name = kind === 'house' ? D.BUILDINGS[id].label : kind === 'lamp' ? '' : D.DOCKS[id].label;
  if (kind === 'boats') return r.ok ? r.n ? `Your boats at ${name} are fine.` : `${name} held. No boat was there.` : r.n ? `${many(r.n, 'boat')} at ${name} ${r.n > 1 ? 'are' : 'is'} damaged and out of work for ${r.hours} hours. Repair ${r.n > 1 ? 'them' : 'her'} after that.` : `The waves hit ${name}, but no boat was there.`;
  if (kind === 'guests') return r.ok ? r.n ? `Your guests at ${name} are fine.` : `${name} held. No guest was there.` : r.n ? `${many(r.n, 'guest')} at ${name} ${r.n > 1 ? 'leave' : 'leaves'}.${r.v ? ` You paid back ${usd(r.v)}.` : ''} Reputation -${r.rep}.` : `The waves hit ${name}, but no guest was there.`;
  if (kind === 'house') return r.ok ? `${name}: nothing is broken.` : r.n ? `${name}: broken. It does not help you until you repair it.` : `${name}: nothing is there any more.`;
  return r.ok ? `The lamp stayed lit. A lost boat came in: ${r.who}. She gives you ${usd(r.v)}. Reputation +${r.rep}.` : 'The lamp went out. Nobody found the way in.';
}
function after(ui, g) {
  const { sim, app } = ui, rows = g.out || [], saved = rows.filter(r => r.ok && r.n), who = saved.find(r => r.key === 'lamp') || saved.find(r => THANKS[r.key.split(':')[0]] && r.who), kind = who?.key.split(':')[0], loss = rows.reduce((n, r) => n + (r.ok ? 0 : r.v), 0);
  return [
    h('header', { class: 't-head', key: 'head' }, h('h1', null, 'The morning after')),
    h('div', { class: 't-body one g-storm', key: 'body' },
      who && h('div', { class: 'named', key: 'who' }, kind === 'boats' ? portrait(`k:${who.who}`) : null, h('p', null, h('b', null, `${who.who}: `), h('q', null, THANKS[kind]))),
      h('ul', { class: 't-news g-rows', key: 'rows' }, [...rows].sort((a, b) => b.ok - a.ok).map(r => { const [k, id] = r.key.split(':'), plot = k === 'house' ? sim.s.plots.findIndex(p => p?.type === id) : -1, p = plot >= 0 && sim.s.plots[plot], why = p?.hurt ? sim.whyNotMend(plot) : '';
        return h('li', { key: r.key }, icon(r.ok ? 'good' : r.key === 'lamp' ? 'night' : 'warn', r.ok ? 'ok' : r.key === 'lamp' ? '' : 'warn'), h('span', null, line(ui, r), !r.ok && k === 'house' && r.n > 0 && h('span', { class: 'g-fix' }, p?.hurt ? [ui.btn(`Repair it, ${usd(p.hurt)}`, () => { if (sim.mend(plot)) { ui.held = null; ui.drawDialog(); } }, { key: 'mend', why }), ui.why(why)] : h('b', { class: 'ok' }, 'It works again.')))); })),
      sim.s.gale.sent > 0 && h('p', { key: 'sent' }, `${many(sim.s.gale.sent, 'fishing boat')} went out into the storm.`),
      loss > 0 && h('p', { class: 'g-time', key: 'loss' }, `The storm cost you about ${usd(loss)}. Everything can be repaired.`)),
    h('footer', { class: 't-foot', key: 'foot' }, ui.btn('Go on', () => ui.closeDialog(), { cls: 'main', key: 'go' }))];
}

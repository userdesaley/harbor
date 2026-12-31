// What the harbor has to say. Turns the events of the rules into messages and says how much each of them matters; teller.js then lets one come after the other.
// Answers to something the player has just pressed, and everything while somebody learns the game, are shown at once (ui.tell).
// It only talks to the interface through a few of its methods, so that tools/flow.mjs can listen to the same news without a page.
import * as D from './data.js';
import * as C from './content.js';
import { usd } from './sim.js';
import { at, clamp, hrs, many, pct, plus } from './dom.js';

export function news(ui) {
  const { sim, app } = ui, on = (name, fn) => sim.on(name, fn), had = new Map(), coming = () => !!sim.s.flag && !sim.s.flag.let;
  on('reset', () => had.clear());

  /* ---------- boats, money and jobs ---------- */
  on('arrive', e => {
    const b = e.own && e.pay > 0 && sim.boat(e.id); if (!b) return; if (e.best && !sim.learning()) ui.tell({ key: 'best', kind: 'good', at: { boat: e.id }, text: `${b.name} brings home ${usd(e.pay)}. No trip has ever paid more!` }, 2);                  // without pay the rules send their own notice
    ui.home.set(e.id, { pay: e.pay, at: sim.s.now });
    // A boat that waits for you stands in the line at the bottom, with her pay and the next trip. Here only the ones that sail by themselves are told, and not for a big fleet, which would never stop talking.
    if (!sim.learning() && !(b.order.repeat && sim.mayRepeat()) || sim.s.boats.length > 8) return;
    const old = ui.said('back'), n = (old?.n || 0) + 1, pay = (old?.pay || 0) + e.pay;
    ui.tell({ key: 'back', kind: 'good', n, pay, at: n === 1 ? { boat: e.id } : null, go: n === 1 ? null : () => ui.openDrawer('fleet'), text: `${n === 1 ? `${b.name} is` : `${n} boats`} back, ${plus(pay)}` }, 3);
  });
  on('money', e => ui.till.take(e));                                                 // it rises over the boat and flies to the sum at the top, see till.js
  on('hit', e => { ui.till.spoil(); app.play('hit'); app.phone?.buzz(35); if (e.loss > 0) ui.float(e.id, `-${usd(e.loss)}`, true); });
  on('contract', e => {
    const jobs = () => ui.openDrawer('contracts');
    if (e.state === 'accepted') return ui.accepted(e.id);
    if (e.state === 'done' || e.state === 'failed') { ui.unsay(`job-${e.id}`); had.delete(e.id); }        // how far it was does not matter any more
    if (e.state === 'done') {
      ui.till.contract(e); app.play(e.bold ? 'bold' : 'done', e.row - 1); app.phone?.buzz(e.bold ? [30, 40, 60] : 30);
      const said = [`${e.bold ? 'Bold contract' : 'Contract'} done: ${e.title}.`, e.bold && e.early >= 60 ? `${plus(e.reward)}, with ${hrs(e.early)} to spare.` : `${plus(e.reward)}.`, e.guest > 1 ? `${e.guest} more guests next morning.` : e.guest ? 'One more guest next morning.' : e.again ? 'The client comes back and pays more.' : '', e.row === 3 || e.row % 5 === 0 ? `That is ${e.row} in a row, all in time!` : ''];
      return ui.tell({ kind: 'good', text: said.filter(Boolean).join(' '), go: jobs }, 1);
    }
    if (e.state === 'late') return ui.tell({ kind: 'bad', sound: 'alert', key: `job-${e.id}`, text: `Only ${hrs(e.left)} left for "${e.title}". ${e.needs < Infinity ? `Your boats need about ${hrs(Math.max(30, Math.round(e.needs / 60) * 60))} more.` : 'No boat of yours can do it now.'}`, act: ['Open Contracts', jobs], go: jobs }, 1, () => sim.s.contracts.active.some(c => c.id === e.id));
    if (e.state === 'failed') return ui.till.spoil(), app.play('failed'), ui.tell({ kind: 'bad', long: true, text: `Contract failed: ${e.title}. ${e.cost ? `You pay ${usd(e.cost)}${e.rep >= 0.05 ? ` and lose ${+e.rep.toFixed(1)} reputation` : ''}.` : 'It costs nothing yet, because you are new. After three finished contracts it costs money and reputation.'}`, go: jobs }, 1);
    // On the way: at half, and when one more like the last one will do. The button at the bottom shows the rest.
    const c = sim.s.contracts.active.find(x => x.id === e.id); if (!c) return; const was = had.get(c.id) || 0, left = c.need - c.have, have = c.have; had.set(c.id, have);
    if (sim.learning() || was < c.need / 2 && c.have >= c.need / 2 || left <= c.have - was) ui.tell({ key: `job-${c.id}`, kind: 'good', text: `${c.title}: ${Math.floor(c.have)} of ${c.need} done.`, go: jobs }, 3, () => sim.s.contracts.active.some(x => x.id === e.id && x.have === have));
  });
  // The test of the town: that it is there, how it goes, and how it ended. The new stage has a window of its own.
  on('exam', e => {
    const see = () => ui.openDrawer('goals'), name = D.TIERS[Math.min(5, sim.s.tier + 1)].name;
    if (e.state === 'open') return ui.tell({ key: 'exam', kind: 'good', icon: 'star', sound: 'success', who: 'The test of the town', text: `One goal is missing for ${name}. Pass a test, and you need no more.`, life: 20, act: ['See the test', see], go: see }, 1, () => !sim.whyNotExam());
    if (e.state === 'part') return ui.tell({ key: 'exam', kind: 'good', text: `Half of the test is done. For the rest there are ${hrs(Math.max(0, e.left))}: ${e.title}.`, go: see }, 1);
    if (e.state === 'failed') { app.play('failed'); ui.tell({ key: 'exam', kind: 'bad', long: true, text: `The time for the test is over. It costs nothing. The next one is easier, from ${sim.at(e.next)}.`, go: see }, 1); }
  });
  on('built', e => {
    if (e.kind === 'mended') return;                        // you have just pressed the button yourself
    const name = e.kind === 'dock' ? D.DOCKS[e.id].label : e.kind === 'building' ? D.BUILDINGS[e.id]?.label : `${D.FINALE.label}, stage ${sim.s.finale.stage} of ${D.FINALE.stages}`;
    const sel = e.kind === 'dock' ? { kind: 'dock', id: e.id } : e.kind === 'building' ? { kind: 'plot', id: e.plot } : { kind: 'finale' };
    ui.tell({ kind: 'good', text: `${name || 'The work'} is ready${e.kind === 'building' && e.level > 1 ? `, level ${e.level}` : ''}.`, go: () => app.visit(sel) }, 2);
  });
  on('report', e => { ui.unsay('evening'); if (e.text && !sim.learning() && ui.stored('harbor-today') !== 'open') ui.tell({ key: 'report', kind: e.net < 0 ? 'bad' : 'info', text: e.text, life: 10, go: () => ui.openToday() }, 0); });

  /* ---------- what the rules say in words ---------- */
  on('notice', e => ui.tell({ text: e.text, kind: e.kind, at: e.at, ...(e.at?.page && { act: ['Open Contracts', () => ui.show(e.at.page)], go: () => ui.show(e.at.page) }) }, e.kind === 'bad' ? 1 : e.kind === 'good' ? 2 : 3));
  on('tip', e => ui.tell({ text: e.text, kind: 'tip', key: `tip-${e.key}`, go: () => ui.show(e.key) }, 3));
  // The Great Storm has a page of its own, so the ordinary storm messages keep quiet.
  on('gale', e => { if (app.guided) app.endSkip(); if (e.state === 'over') { ui.unsay('storm'); return; } if (e.state === 'here') ui.notice({ key: 'storm', kind: 'bad', icon: 'storm', text: `The Great Storm is here.${e.tomas > 0 ? ' Tomas chose for the free teams.' : ''}`, act: ['See your teams', () => ui.showGale()], go: () => ui.showGale() }); });
  // The Night of Lights: its pages open by themselves, this says when the boats go out.
  on('lights', e => { if (app.guided) app.endSkip(); if (e.state === 'here') ui.notice({ key: 'lights', kind: 'good', icon: 'star', text: `The fog is here. Your boats light the way.${e.tomas > 0 ? ' Tomas chose for you.' : ''}`, act: ['See your lights', () => app.seeLights()], go: () => ui.showLights() }); if (e.state === 'over') ui.unsay('lights'); });
  on('weather', e => {
    if (sim.galeOn()) { const g = sim.gale(); if (e.soon) { if (app.guided) app.endSkip(); ui.notice({ key: 'storm', kind: 'bad', icon: 'storm', text: `The Great Storm comes at ${at(g.at)}.${g.free ? ` You can still save ${many(g.free, 'more thing')}.` : ''}`, act: sim._shy().length ? ['Recall the boats', () => sim.recallShy()] : ['See your teams', () => ui.showGale()], go: () => ui.showGale() }); } return; }
    if (e.soon && app.guided) app.endSkip();
    if (e.soon) ui.notice({ key: 'storm', kind: 'bad', text: `A storm comes at ${at(sim.stormAhead()?.from ?? sim.s.now + 180)}. ${sim._shy().length ? `A boat it catches at sea keeps ${pct(D.STORM.pay)} of her pay. Fishing boats` : 'Fishing boats'} go on working, at a risk.`, act: sim._shy().length ? ['Recall the others', () => sim.recallShy()] : undefined, go: () => ui.weather() });
    else if (e.state === 'storm') ui.notice({ key: 'storm', kind: 'bad', text: 'The storm is here. Passenger boats stay in port. Fishing boats may go out, at a risk.', act: null, go: () => ui.weather() });
    else ui.unsay('storm');
  });

  /* ---------- people ---------- */
  // An answer to what the player said comes at once, a first word or a line on the radio waits for a quiet moment.
  on('word', e => {
    if (e.story && ui.tale) return ui.queue.push(...e.lines);
    const n = { key: `word-${e.intro || e.face || 'news'}`, kind: 'word', sound: e.face === 'vivian' ? 'radio' : 'word', face: e.face, who: e.name, text: e.text, gain: e.gain, life: e.intro ? clamp(8 + e.text.length * 0.07, 14, 28) : 16, intro: e.intro, act: ui.leads(e.intro) ? ['Show me', () => ui.show(e.intro)] : undefined, go: () => ui.show(e.intro) };
    if (e.lines) ui.notice(n); else ui.tell(n, e.intro ? 2 : 3, e.intro === 'flag' || e.about === 'move' ? coming : null);                              // after a deal she no longer asks to be met
  });
  // What a skipper has heard or seen of somebody who comes to the quay some hours later, or the next morning. Whoever is on board gets off at once: then the card has the word of the skipper.
  on('lead', e => { const see = () => ui.show('people'); ui.tell({ key: 'lead', kind: 'word', sound: 'word', face: `k:${e.by}`, who: e.by, text: e.text, gain: ui.moreOf(), life: clamp(8 + e.text.length * 0.07, 14, 22), go: see }, 2, () => sim.s.lead?.who === e.who && sim.s.lead.told > 0); });
  // Boats on Repeat find no good trip any more: what they do for the rest of the day is one press.
  on('dry', e => {
    const L = () => sim.dryBoats(e.route), n = L().length, b = sim.boat(e.boat), say = how => () => sim.answerDry(e.route, how), other = L().some(b => sim.dryTrip(b, 'other')), half = L().some(b => sim.dryTrip(b, 'half'));
    ui.tell({ key: `dry-${e.route}`, kind: 'info', icon: 'repeat', sound: 'alert', who: `${sim.sea(e.route).place}: no trip at full pay left today`, text: n > 1 ? `${n} boats on Repeat wait. What shall they do?` : `${b.name} is on Repeat and waits. What shall she do?`, life: 26,
      acts: [other && ['Another trip', say('other')], half && ['Half pay', say('half')], ['Wait for 06:00', say('wait')]].filter(Boolean), go: () => ui.openDrawer('fleet') }, 1, () => sim.dryAsks().includes(e.route));
  });
  on('evening', e => ui.tell({ key: 'evening', kind: 'info', icon: 'night', who: 'Evening', text: `${e.best ? `${e.best} ` : ''}Tomorrow: ${e.next}`, life: 14, go: () => ui.openToday() }, 1, () => sim.s.now % 1440 >= 1200));
  on('call', e => { const Q = C.CALLS[e.route], see = () => ui.openDrawer('town'); ui.tell({ key: 'call', kind: 'word', sound: 'word', face: e.who, who: sim.faceName(e.who), text: Q.text, life: 20, act: ['See the request', see], go: see }, 2, () => sim.s.call?.route === e.route); });
  on('rival', e => {
    const n = ui.heard(e.text); if (['won', 'gone', 'deal'].includes(e.kind)) { const go = () => ui.build('projects'); if (n) n.go = go; else ui.tell({ kind: 'good', text: e.text, go }, 1); return; }          // the rules may have said it already
    if (n) Object.assign(n, { ok: e.kind === 'flag' ? coming : undefined, key: e.kind === 'flag' ? 'flag' : undefined, go: () => ui.showRival(), act: e.kind === 'flag' ? ['Look at her', () => ui.showRival()] : undefined, left: 20, life: 20 });
  });

  /* ---------- things to see, and cards ---------- */
  on('found', e => e.set === 'trail' || ui.tell({ kind: 'good', sound: 'find', art: e.key, who: `New: ${e.label}`, text: e.text, life: 14, go: () => ui.showFind(e.key) }, 2));
  on('sight', e => ui.tell({ key: 'sight', kind: 'good', sound: 'find', art: e.kind, text: C.SIGHTS[e.kind].text, life: 12, act: ['Look', () => app.lookAt()], go: () => app.lookAt() }, 1, () => sim.s.sight?.kind === e.kind));
  // A card that cannot wait is dealt at once. The others wait for their turn, and until then nothing on the page speaks of them.
  on('card', ({ card }) => {
    if (card.kind === 'urgent' || ui.direct()) return ui.deal(card.id);
    ui.unseen.add(card.id); ui.tell({ key: card.id, card: card.id }, C.EVENTS[card.key] ? 1 : 2, () => sim.s.cards.includes(card));
  });
  on('cardClosed', e => ui.closed(e.id));
}

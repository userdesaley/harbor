// What is told, and when. The rules offer their news here, and the teller lets one thing come after the other, with time to read and to look around in between.
// It knows nothing of the page or of the harbor: news.js says how much each thing matters, ui.js shows what comes out, tools/flow.mjs measures it.

// How long after the last thing the next one may come, in seconds: news that matter, and the others by how many wait. After HUSH seconds of nothing the harbor itself does something small.
export const GAP = { soon: 5, one: 22, some: 16, many: 12 }, HUSH = 40;
const BREATH = 3;                                                                 // after a page is closed the harbor is seen first

export class Teller {
  constructor() { this.clear(); }
  clear() { this.wait = []; this.since = GAP.one; }
  // rank: 0 = first in line, 1 = as soon as there is a place, 2 = when it is quiet, 3 = only when nothing else waits. ok: false once nobody needs to hear it any more.
  // News with the key of something that still waits take its place, so what is told is always the latest.
  offer(n, rank = 2, ok = null) {
    const i = n.key ? this.wait.findIndex(w => w.n.key === n.key) : -1, w = { n, rank, ok };
    if (i < 0) this.wait.push(w); else this.wait[i] = { n: { ...this.wait[i].n, ...n }, rank: Math.min(rank, this.wait[i].rank), ok };
  }
  find(test) { return this.wait.find(w => test(w.n))?.n || null; }
  drop(test) { this.wait = this.wait.filter(w => !test(w.n)); }
  // Something was shown without waiting: an answer, or what cannot wait. The rest keeps its distance from it.
  told() { this.since = 0; }
  // Seconds since the last thing, when nothing waits.
  get quiet() { return this.wait.length ? 0 : this.since; }
  gap(rank) { const n = this.wait.length; return rank < 2 ? GAP.soon : n > 4 ? GAP.many : n > 2 ? GAP.some : GAP.one; }
  // Called with the seconds that have passed. free: the harbor is in sight, the clock runs, and nobody talks or steers. calm: nothing is being read just now; news that matter do not wait for that, but a card would cover them.
  // Returns what is to be told now, or null.
  next(dt, free = true, calm = true) {
    if (!free) { this.since = Math.min(this.since, GAP.one - BREATH); return null; }
    this.since += dt; if (!this.wait.length) return null;
    this.wait = this.wait.filter(w => !w.ok || w.ok()); let i = 0; this.wait.forEach((w, k) => { if (w.rank < this.wait[i].rank) i = k; });
    const w = this.wait[i]; if (!w || this.since < this.gap(w.rank) || !calm && (w.rank > 1 || w.n.card)) return null;
    this.wait.splice(i, 1); this.since = 0; if (w.ok) w.n.ok = w.ok; return w.n;
  }
}

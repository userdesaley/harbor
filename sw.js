// Makes Harbor an app that also opens without internet. With internet the newest files always come first; the kept copy is only used when the network fails.
// FILES is everything the game loads. tools/app.mjs checks that nothing is missing here.
const KEEP = 'harbor-files', FILES = [
  './',
  'style.css',
  'today.css',
  'phone.css',
  'manifest.webmanifest',
  'icons/apple-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'lib/OrbitControls.js',
  'lib/three.module.min.js',
  'js/audio.js',
  'js/begin.js',
  'js/buildings.js',
  'js/buoys.js',
  'js/camera.js',
  'js/cleaners.js',
  'js/content.js',
  'js/country.js',
  'js/data.js',
  'js/dom.js',
  'js/effects.js',
  'js/faces.js',
  'js/fleet.js',
  'js/folk.js',
  'js/gfx.js',
  'js/hazards.js',
  'js/he.js',
  'js/input.js',
  'js/lang.js',
  'js/layout.js',
  'js/life.js',
  'js/main.js',
  'js/nav.js',
  'js/people.js',
  'js/phone.js',
  'js/plants.js',
  'js/ships.js',
  'js/sights.js',
  'js/sim.js',
  'js/sky.js',
  'js/terrain.js',
  'js/today.js',
  'js/tow.js',
  'js/ui.js',
  'js/water.js',
  'js/waves.js',
  'js/wheel.js',
  'js/world.js',
];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(KEEP).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const PATHS = new Set(FILES.map(f => new URL(f, self.registration.scope).pathname));
self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), page = q.mode === 'navigate'; if (q.method !== 'GET' || u.origin !== location.origin) return;
  const path = u.pathname.replace(/index\.html$/, ''); if (!PATHS.has(path)) return;          // pictures and the video stay out of the way
  e.respondWith((async () => {
    const box = await caches.open(KEEP), key = u.origin + path;
    try { const r = await fetch(page ? q : new Request(q, { cache: 'no-cache' })); if (r.ok) e.waitUntil(box.put(key, r.clone())); return r; }
    catch (err) { const kept = await box.match(key); if (kept) return kept; throw err; }
  })());
});

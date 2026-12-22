// Offline support. Site files: network first, so updates show up right away when online.
// Character art: cache first, so collections load fast and offline.
const SHELL = 'shokan-shell-v34', ART = 'shokan-art-v1', ART_MAX = 1500;
const CORE = ['./', 'index.html', 'style.css', 'data.js', 'ratings.js', 'js/core.js', 'js/card3d.js', 'js/city3d.js', 'js/street3d.js', 'js/rooms3d.js', 'js/tower3d.js', 'js/cityart.js', 'js/pack3d.js', 'js/view3d.js', 'js/clip.js', 'js/open.js', 'js/pages.js', 'js/arcade.js', 'js/online.js', 'js/feedback.js', 'js/cine.js', 'js/fightwho.js', 'js/fightcast.js', 'js/fightplay.js', 'js/fightwork.js', 'js/fighter3d.js', 'js/fight3d.js', 'js/fights.js', 'js/fightmore.js', 'js/fightall.js', 'js/fightmake.js', 'js/places3d.js', 'js/draft.js', 'js/battle.js', 'js/tower.js', 'js/world.js', 'js/beta.js', 'js/hub.js', 'js/xmas.js', 'art/frost.svg', 'art/back.svg', 'art/roof-far.webp', 'art/roof-near.webp', 'art/temple-far.webp', 'art/temple-near.webp', 'art/roof-snow-far.webp', 'art/roof-snow-near.webp', 'art/temple-snow-far.webp', 'art/temple-snow-near.webp', 'sfx.js', 'bg.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SHELL && k !== ART).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
async function trim() { const c = await caches.open(ART), ks = await c.keys(); for (let i = 0; i < ks.length - ART_MAX; i++) await c.delete(ks[i]); }
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    if (url.pathname.endsWith('version.json')) return;
    e.respondWith(fetch(req, { cache: 'no-cache' }).then((r) => { if (r.ok) { const cl = r.clone(); caches.open(SHELL).then((c) => c.put(url.search ? url.origin + url.pathname : req, cl)); } return r; }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
  } else if (url.hostname === 's4.anilist.co' || url.hostname.endsWith('gstatic.com') || url.hostname === 'fonts.googleapis.com') {
    e.respondWith(caches.open(ART).then(async (c) => {
      const hit = await c.match(req); if (hit) return hit;
      const r = await fetch(req); if (r.ok || r.type === 'opaque') { c.put(req, r.clone()); trim(); } return r;
    }).catch(() => fetch(req)));
  }
});
